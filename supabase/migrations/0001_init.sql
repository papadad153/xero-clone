-- =====================================================================
-- Supplier Payments (Xero-style AP) — initial schema
-- Correctness rules are enforced IN THE DATABASE, not only in the UI:
--   * a bill can never be paid twice (one open payment per bill)
--   * a payment can never exceed the bill's outstanding balance
--   * only APPROVED bills can be put into a payment batch
--   * bank details are snapshotted when the batch is created
--   * exported payments are immutable; every change is audit-logged
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Enums ----------
create type public.user_role      as enum ('pending', 'staff', 'approver', 'admin');
create type public.bill_status    as enum ('draft', 'awaiting_approval', 'approved', 'paid', 'void');
create type public.batch_status   as enum ('draft', 'exported', 'paid', 'cancelled');
create type public.payment_status as enum ('pending', 'exported', 'paid', 'failed', 'cancelled');
create type public.payment_method as enum ('FAST', 'GIRO');

-- ---------- Profiles / team ----------
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  full_name  text,
  role       public.user_role not null default 'pending',
  created_at timestamptz not null default now()
);

create or replace function public.app_role()
returns public.user_role language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role in ('staff','approver','admin') from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.can_approve()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role in ('approver','admin') from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

-- First user to sign up becomes admin; everyone after is 'pending' until an admin grants access.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when exists (select 1 from public.profiles) then 'pending'::public.user_role
         else 'admin'::public.user_role end
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Shared helpers ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create or replace function public.sg_today()
returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Singapore')::date
$$;

-- ---------- Company settings (single row) ----------
create table public.company_settings (
  id                          smallint primary key default 1 check (id = 1),
  company_name                text not null default 'Yacht Luxe Maison Private Limited',
  uob_company_id              text,
  originating_account_number  text check (originating_account_number ~ '^[0-9]{10}$'),
  originating_account_name    text,
  default_payment_method      public.payment_method not null default 'GIRO',
  updated_at                  timestamptz not null default now()
);
insert into public.company_settings (id) values (1);

create trigger company_settings_updated_at before update on public.company_settings
  for each row execute function public.set_updated_at();

-- ---------- Suppliers ----------
create table public.suppliers (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (length(btrim(name)) > 0),
  uen             text,
  email           text,
  phone           text,
  bank_name       text not null,
  bank_bic        text not null check (bank_bic ~ '^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$'),
  account_number  text not null check (account_number ~ '^[0-9]{3,34}$'),
  account_name    text not null check (length(btrim(account_name)) between 1 and 140),
  payment_method  public.payment_method not null default 'GIRO',
  is_active       boolean not null default true,
  notes           text,
  created_by      uuid default auth.uid() references auth.users (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index suppliers_name_uq on public.suppliers (lower(btrim(name)));

create trigger suppliers_updated_at before update on public.suppliers
  for each row execute function public.set_updated_at();

-- ---------- Bills (supplier invoices) ----------
create table public.bills (
  id            uuid primary key default gen_random_uuid(),
  supplier_id   uuid not null references public.suppliers (id) on delete restrict,
  bill_number   text not null check (length(btrim(bill_number)) > 0),
  reference     text,
  bill_date     date not null default public.sg_today(),
  due_date      date not null,
  currency      char(3) not null default 'SGD' check (currency = 'SGD'), -- FAST/GIRO is SGD only
  subtotal      numeric(14,2) not null check (subtotal >= 0),
  gst_amount    numeric(14,2) not null default 0 check (gst_amount >= 0),
  total         numeric(14,2) generated always as (subtotal + gst_amount) stored,
  amount_paid   numeric(14,2) not null default 0 check (amount_paid >= 0),
  balance       numeric(14,2) generated always as (subtotal + gst_amount - amount_paid) stored,
  status        public.bill_status not null default 'awaiting_approval',
  approved_by   uuid references auth.users (id),
  approved_at   timestamptz,
  notes         text,
  created_by    uuid default auth.uid() references auth.users (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint bills_unique_number   unique (supplier_id, bill_number),       -- no duplicate invoices
  constraint bills_due_after_bill  check (due_date >= bill_date),
  constraint bills_total_positive  check (subtotal + gst_amount > 0),
  constraint bills_not_overpaid    check (amount_paid <= subtotal + gst_amount),
  constraint bills_paid_consistent check ((status = 'paid') = (amount_paid >= subtotal + gst_amount))
);
create index bills_status_due_idx on public.bills (status, due_date);
create index bills_supplier_idx on public.bills (supplier_id);

create trigger bills_updated_at before update on public.bills
  for each row execute function public.set_updated_at();

-- ---------- Payment batches (one UOB upload file each) ----------
create sequence public.batch_seq;

create table public.payment_batches (
  id                          uuid primary key default gen_random_uuid(),
  batch_number                text not null unique default
    ('PAY-' || to_char(now() at time zone 'Asia/Singapore', 'YYYYMMDD') || '-' || lpad(nextval('public.batch_seq')::text, 4, '0')),
  value_date                  date not null,
  status                      public.batch_status not null default 'draft',
  originating_account_number  text,
  total_amount                numeric(14,2) not null default 0,
  payment_count               integer not null default 0,
  file_name                   text,
  notes                       text,
  created_by                  uuid default auth.uid() references auth.users (id),
  created_at                  timestamptz not null default now(),
  exported_by                 uuid references auth.users (id),
  exported_at                 timestamptz,
  paid_by                     uuid references auth.users (id),
  paid_at                     timestamptz,
  cancelled_by                uuid references auth.users (id),
  cancelled_at                timestamptz
);
create index payment_batches_status_idx on public.payment_batches (status, created_at desc);

-- ---------- Payments (one line in the UOB file) ----------
create table public.payments (
  id                    uuid primary key default gen_random_uuid(),
  batch_id              uuid not null references public.payment_batches (id) on delete cascade,
  bill_id               uuid not null references public.bills (id) on delete restrict,
  supplier_id           uuid not null references public.suppliers (id) on delete restrict,
  amount                numeric(14,2) not null check (amount > 0),
  -- snapshot of payee details at batch creation (later supplier edits do not change an exported file)
  payee_name            text not null,
  payee_bank_bic        text not null,
  payee_account_number  text not null,
  payee_email           text,
  payment_method        public.payment_method not null,
  payment_reference     text not null,
  status                public.payment_status not null default 'pending',
  bank_reference        text,
  failure_reason        text,
  paid_at               timestamptz,
  created_by            uuid default auth.uid() references auth.users (id),
  created_at            timestamptz not null default now()
);
create index payments_batch_idx on public.payments (batch_id);
create index payments_bill_idx on public.payments (bill_id);
create index payments_supplier_idx on public.payments (supplier_id);
-- A bill can be in at most ONE open payment at any time → no double payment.
create unique index payments_one_open_per_bill on public.payments (bill_id)
  where status in ('pending', 'exported');

-- ---------- Audit log ----------
create table public.audit_log (
  id          bigint generated always as identity primary key,
  table_name  text not null,
  record_id   text,
  action      text not null,
  old_data    jsonb,
  new_data    jsonb,
  changed_by  uuid,
  changed_at  timestamptz not null default now()
);
create index audit_log_record_idx on public.audit_log (table_name, record_id);
create index audit_log_time_idx on public.audit_log (changed_at desc);

create or replace function public.audit_trigger()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (table_name, record_id, action, old_data, new_data, changed_by)
  values (
    tg_table_name,
    coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id'),
    tg_op,
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end,
    auth.uid()
  );
  return null;
end $$;

create trigger audit_suppliers        after insert or update or delete on public.suppliers        for each row execute function public.audit_trigger();
create trigger audit_bills            after insert or update or delete on public.bills            for each row execute function public.audit_trigger();
create trigger audit_payment_batches  after insert or update or delete on public.payment_batches  for each row execute function public.audit_trigger();
create trigger audit_payments         after insert or update or delete on public.payments         for each row execute function public.audit_trigger();
create trigger audit_company_settings after update on public.company_settings                    for each row execute function public.audit_trigger();
create trigger audit_profiles         after update on public.profiles                            for each row execute function public.audit_trigger();

-- =====================================================================
-- Business-rule triggers
-- =====================================================================

-- Bills: guard amounts, approval and system-managed fields
create or replace function public.bills_guard()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_has_payments boolean;
begin
  if tg_op = 'INSERT' then
    new.amount_paid := 0;
    if new.status = 'paid' then
      raise exception 'A new bill cannot be created as paid';
    end if;
    if new.status = 'approved' then
      if auth.uid() is not null and not public.can_approve() then
        raise exception 'Only approvers can approve bills';
      end if;
      new.approved_by := auth.uid();
      new.approved_at := now();
    end if;
    return new;
  end if;

  -- UPDATE
  if new.amount_paid is distinct from old.amount_paid and pg_trigger_depth() <= 1 then
    raise exception 'amount_paid is system-managed and cannot be edited';
  end if;

  select exists (
    select 1 from public.payments p
    where p.bill_id = old.id and p.status in ('pending','exported','paid')
  ) into v_has_payments;

  if v_has_payments and (
       new.subtotal    is distinct from old.subtotal
    or new.gst_amount  is distinct from old.gst_amount
    or new.supplier_id is distinct from old.supplier_id
    or new.bill_number is distinct from old.bill_number) then
    raise exception 'Bill % has payments; amount, supplier and number are locked', old.bill_number;
  end if;

  if new.status is distinct from old.status then
    -- system transitions (driven by payments) are allowed
    if pg_trigger_depth() > 1 and (new.status = 'paid' or old.status = 'paid') then
      return new;
    end if;

    if new.status = 'paid' or old.status = 'paid' then
      raise exception 'Paid status is set automatically when a payment batch is marked paid';
    end if;

    if new.status = 'approved' then
      if auth.uid() is not null and not public.can_approve() then
        raise exception 'Only approvers can approve bills';
      end if;
      new.approved_by := auth.uid();
      new.approved_at := now();
    end if;

    if old.status = 'approved' and exists (
      select 1 from public.payments p where p.bill_id = old.id and p.status in ('pending','exported')
    ) then
      raise exception 'Bill % is in an open payment batch; cancel the batch first', old.bill_number;
    end if;

    if new.status = 'void' and v_has_payments then
      raise exception 'Bill % has payments and cannot be voided', old.bill_number;
    end if;

    if new.status in ('draft','awaiting_approval') then
      new.approved_by := null;
      new.approved_at := null;
    end if;
  end if;

  return new;
end $$;

create trigger bills_guard before insert or update on public.bills
  for each row execute function public.bills_guard();

-- Payments: validate + snapshot on insert, immutability + legal transitions on update
create or replace function public.payments_guard()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_bill   public.bills%rowtype;
  v_sup    public.suppliers%rowtype;
  v_bstat  public.batch_status;
begin
  if tg_op = 'INSERT' then
    select * into v_bill from public.bills where id = new.bill_id for update;
    if not found then raise exception 'Bill not found'; end if;
    if v_bill.status <> 'approved' then
      raise exception 'Bill % is not approved (status: %)', v_bill.bill_number, v_bill.status;
    end if;
    if new.amount > v_bill.balance then
      raise exception 'Payment % exceeds outstanding balance % on bill %', new.amount, v_bill.balance, v_bill.bill_number;
    end if;

    select status into v_bstat from public.payment_batches where id = new.batch_id for update;
    if v_bstat is distinct from 'draft' then
      raise exception 'Payments can only be added to a draft batch';
    end if;

    select * into v_sup from public.suppliers where id = v_bill.supplier_id;
    if not v_sup.is_active then
      raise exception 'Supplier % is inactive', v_sup.name;
    end if;

    new.supplier_id          := v_sup.id;
    new.payee_name           := btrim(v_sup.account_name);
    new.payee_bank_bic       := v_sup.bank_bic;
    new.payee_account_number := v_sup.account_number;
    new.payee_email          := v_sup.email;
    new.payment_method       := v_sup.payment_method;
    new.payment_reference    := left(btrim(v_bill.bill_number), 35);
    new.status               := 'pending';
    new.paid_at              := null;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.batch_id is distinct from old.batch_id
      or new.bill_id is distinct from old.bill_id
      or new.supplier_id is distinct from old.supplier_id
      or new.amount is distinct from old.amount
      or new.payee_name is distinct from old.payee_name
      or new.payee_bank_bic is distinct from old.payee_bank_bic
      or new.payee_account_number is distinct from old.payee_account_number
      or new.payment_method is distinct from old.payment_method
      or new.payment_reference is distinct from old.payment_reference then
      raise exception 'Payment details are locked once created';
    end if;

    if new.status is distinct from old.status then
      if not (
           (old.status = 'pending'  and new.status in ('exported','cancelled'))
        or (old.status = 'exported' and new.status in ('paid','failed','cancelled'))
        or (old.status = 'paid'     and new.status = 'failed')
      ) then
        raise exception 'Illegal payment status change % -> %', old.status, new.status;
      end if;
      if new.status = 'paid' then new.paid_at := now(); end if;
      if new.status = 'failed' then new.paid_at := null; end if;
    end if;
    return new;
  end if;

  -- DELETE: only while batch is still draft
  select status into v_bstat from public.payment_batches where id = old.batch_id;
  if v_bstat is not null and v_bstat <> 'draft' then
    raise exception 'Payments in an exported batch cannot be deleted';
  end if;
  return old;
end $$;

create trigger payments_guard before insert or update or delete on public.payments
  for each row execute function public.payments_guard();

-- After any payment change: recompute bill paid amount/status and batch totals
create or replace function public.payments_sync()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_bill_id  uuid := coalesce(new.bill_id, old.bill_id);
  v_batch_id uuid := coalesce(new.batch_id, old.batch_id);
  v_paid     numeric(14,2);
begin
  select coalesce(sum(amount), 0) into v_paid
  from public.payments where bill_id = v_bill_id and status = 'paid';

  update public.bills b
     set amount_paid = v_paid,
         status = case
                    when v_paid >= b.subtotal + b.gst_amount then 'paid'::public.bill_status
                    when b.status = 'paid' then 'approved'::public.bill_status
                    else b.status
                  end
   where b.id = v_bill_id
     and (b.amount_paid is distinct from v_paid
          or (v_paid >= b.subtotal + b.gst_amount) <> (b.status = 'paid'));

  if tg_op in ('INSERT','DELETE') then
    update public.payment_batches pb
       set total_amount  = coalesce((select sum(amount) from public.payments where batch_id = v_batch_id), 0),
           payment_count = (select count(*) from public.payments where batch_id = v_batch_id)
     where pb.id = v_batch_id;
  end if;
  return null;
end $$;

create trigger payments_sync after insert or update or delete on public.payments
  for each row execute function public.payments_sync();

-- Batches: legal transitions only
create or replace function public.batches_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'draft';
    if new.value_date < public.sg_today() then
      raise exception 'Value date cannot be in the past';
    end if;
    return new;
  end if;

  if old.status <> 'draft' and new.value_date is distinct from old.value_date then
    raise exception 'Value date is locked after export';
  end if;

  if new.status is distinct from old.status then
    if not (
         (old.status = 'draft'    and new.status in ('exported','cancelled'))
      or (old.status = 'exported' and new.status in ('paid','cancelled'))
    ) then
      raise exception 'Illegal batch status change % -> %', old.status, new.status;
    end if;

    if new.status = 'exported' then
      if new.payment_count = 0 then raise exception 'Batch has no payments'; end if;
      select originating_account_number into new.originating_account_number
        from public.company_settings where id = 1;
      if new.originating_account_number is null then
        raise exception 'Set the UOB originating account in Settings first';
      end if;
      new.exported_by := auth.uid();
      new.exported_at := now();
    elsif new.status = 'paid' then
      if auth.uid() is not null and not public.can_approve() then
        raise exception 'Only approvers can mark a batch as paid';
      end if;
      new.paid_by := auth.uid();
      new.paid_at := now();
    elsif new.status = 'cancelled' then
      new.cancelled_by := auth.uid();
      new.cancelled_at := now();
    end if;
  end if;
  return new;
end $$;

create trigger batches_guard before insert or update on public.payment_batches
  for each row execute function public.batches_guard();

-- =====================================================================
-- RPCs (atomic, run with caller's permissions so RLS applies)
-- =====================================================================

create or replace function public.create_payment_batch(p_bill_ids uuid[], p_value_date date)
returns uuid language plpgsql set search_path = '' as $$
declare
  v_batch uuid;
  v_bill  record;
begin
  if not public.is_member() then raise exception 'Not authorised'; end if;
  if p_bill_ids is null or array_length(p_bill_ids, 1) is null then
    raise exception 'Select at least one bill';
  end if;

  insert into public.payment_batches (value_date) values (p_value_date) returning id into v_batch;

  for v_bill in
    select id, balance from public.bills where id = any (p_bill_ids) order by due_date, bill_number
  loop
    insert into public.payments (batch_id, bill_id, supplier_id, amount,
      payee_name, payee_bank_bic, payee_account_number, payment_method, payment_reference)
    values (v_batch, v_bill.id, '00000000-0000-0000-0000-000000000000', v_bill.balance,
      '-', '-', '-', 'GIRO', '-');   -- placeholders; real values set by payments_guard snapshot
  end loop;

  if (select payment_count from public.payment_batches where id = v_batch) <> array_length(p_bill_ids, 1) then
    raise exception 'Some selected bills were not found';
  end if;
  return v_batch;
end $$;

create or replace function public.export_payment_batch(p_batch_id uuid, p_file_name text)
returns void language plpgsql set search_path = '' as $$
begin
  if not public.is_member() then raise exception 'Not authorised'; end if;
  update public.payment_batches set status = 'exported', file_name = p_file_name
   where id = p_batch_id and status = 'draft';
  update public.payments set status = 'exported' where batch_id = p_batch_id and status = 'pending';
end $$;

create or replace function public.mark_batch_paid(p_batch_id uuid)
returns void language plpgsql set search_path = '' as $$
begin
  if not public.can_approve() then raise exception 'Only approvers can mark a batch as paid'; end if;
  update public.payment_batches set status = 'paid' where id = p_batch_id;
  if not found then raise exception 'Batch not found'; end if;
  update public.payments set status = 'paid' where batch_id = p_batch_id and status = 'exported';
end $$;

create or replace function public.cancel_payment_batch(p_batch_id uuid)
returns void language plpgsql set search_path = '' as $$
begin
  if not public.is_member() then raise exception 'Not authorised'; end if;
  update public.payments set status = 'cancelled'
   where batch_id = p_batch_id and status in ('pending','exported');
  update public.payment_batches set status = 'cancelled' where id = p_batch_id;
  if not found then raise exception 'Batch not found'; end if;
end $$;

create or replace function public.mark_payment_failed(p_payment_id uuid, p_reason text)
returns void language plpgsql set search_path = '' as $$
begin
  if not public.can_approve() then raise exception 'Only approvers can mark payments failed'; end if;
  update public.payments set status = 'failed', failure_reason = p_reason where id = p_payment_id;
  if not found then raise exception 'Payment not found'; end if;
end $$;

-- =====================================================================
-- Row Level Security — only team members (staff/approver/admin) see data
-- =====================================================================
alter table public.profiles         enable row level security;
alter table public.company_settings enable row level security;
alter table public.suppliers        enable row level security;
alter table public.bills            enable row level security;
alter table public.payment_batches  enable row level security;
alter table public.payments         enable row level security;
alter table public.audit_log        enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_member()));
create policy profiles_admin_update on public.profiles for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy settings_select on public.company_settings for select to authenticated
  using ((select public.is_member()));
create policy settings_update on public.company_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy suppliers_select on public.suppliers for select to authenticated using ((select public.is_member()));
create policy suppliers_insert on public.suppliers for insert to authenticated with check ((select public.is_member()));
create policy suppliers_update on public.suppliers for update to authenticated using ((select public.is_member())) with check ((select public.is_member()));
create policy suppliers_delete on public.suppliers for delete to authenticated using ((select public.is_admin()));

create policy bills_select on public.bills for select to authenticated using ((select public.is_member()));
create policy bills_insert on public.bills for insert to authenticated with check ((select public.is_member()));
create policy bills_update on public.bills for update to authenticated using ((select public.is_member())) with check ((select public.is_member()));
create policy bills_delete on public.bills for delete to authenticated using ((select public.is_admin()) and status in ('draft','awaiting_approval','void'));

create policy batches_select on public.payment_batches for select to authenticated using ((select public.is_member()));
create policy batches_insert on public.payment_batches for insert to authenticated with check ((select public.is_member()));
create policy batches_update on public.payment_batches for update to authenticated using ((select public.is_member())) with check ((select public.is_member()));

create policy payments_select on public.payments for select to authenticated using ((select public.is_member()));
create policy payments_insert on public.payments for insert to authenticated with check ((select public.is_member()));
create policy payments_update on public.payments for update to authenticated using ((select public.is_member())) with check ((select public.is_member()));
create policy payments_delete on public.payments for delete to authenticated using ((select public.is_member()));

create policy audit_select on public.audit_log for select to authenticated using ((select public.is_member()));

-- Lock down anon
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from anon, public;
grant execute on function
  public.app_role(), public.is_member(), public.can_approve(), public.is_admin(), public.sg_today(),
  public.create_payment_batch(uuid[], date), public.export_payment_batch(uuid, text),
  public.mark_batch_paid(uuid), public.cancel_payment_batch(uuid), public.mark_payment_failed(uuid, text)
to authenticated;
-- trigger functions must stay executable for the owner only; triggers run regardless

-- Trigger functions are not callable via the API
revoke execute on function public.audit_trigger(), public.handle_new_user(), public.bills_guard(),
  public.payments_guard(), public.payments_sync(), public.batches_guard(), public.set_updated_at()
from authenticated, anon, public;
