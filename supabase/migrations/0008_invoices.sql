-- Company billing details (printed on invoices)
alter table public.company_settings
  add column uen text default '202238554C',
  add column address text default 'Marina Bay Financial Centre Tower 1, 8 Marina Blvd, Level 11, Singapore 018981',
  add column business_contact text default '(65) 91738177',
  add column bank_label text default 'UOB E-BUSINESS',
  add column receiving_account_name text default 'Yacht Luxe Maison Private Limited',
  add column receiving_account_number text default '465-329-626-0',
  add column paynow_id text default '202238554C',
  add column instagram text default '@yacht_luxe',
  add column website text default 'www.yacht-luxe.com';

-- Invoice numbering: one atomic counter per year -> "2026 - 2083"
create table public.invoice_counters (year int primary key, last_no int not null check (last_no >= 0));
alter table public.invoice_counters enable row level security;  -- no policies: only the functions below touch it
insert into public.invoice_counters (year, last_no) values (2026, 2082);

create table public.invoices (
  id              uuid primary key default gen_random_uuid(),
  invoice_no      text not null unique,
  year            int  not null,
  seq             int  not null,
  status          text not null default 'draft' check (status in ('draft','sent','paid','void')),
  invoice_date    date not null default public.sg_today(),
  client_company  text not null check (length(btrim(client_company)) > 0),
  client_address  text,
  client_contact  text,
  client_mobile   text,
  client_email    text,
  client_ref      text,
  yacht_id        uuid references public.yachts (id) on delete set null,
  yacht_name      text not null,
  charter_date    date,
  start_time      time,
  end_time        time,
  hours           numeric(4,1) check (hours > 0),
  guests          int check (guests > 0),
  service_pct     numeric(5,2) not null default 10 check (service_pct between 0 and 100),
  subtotal        numeric(14,2) not null default 0,
  service_amount  numeric(14,2) not null default 0,
  discount        numeric(14,2) not null default 0 check (discount >= 0),
  total           numeric(14,2) not null default 0 check (total >= 0),
  notes           text,
  created_by      uuid default auth.uid() references auth.users (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (year, seq)
);
create trigger invoices_updated_at before update on public.invoices
  for each row execute function public.set_updated_at();

create table public.invoice_lines (
  id          uuid primary key default gen_random_uuid(),
  invoice_id  uuid not null references public.invoices (id) on delete cascade,
  position    int  not null,
  line_type   text not null default 'priced' check (line_type in ('priced','included','complimentary')),
  description text not null check (length(btrim(description)) > 0),
  quantity    text,
  amount      numeric(14,2) check (amount >= 0)
);
create index invoice_lines_idx on public.invoice_lines (invoice_id, position);

alter table public.invoices enable row level security;
alter table public.invoice_lines enable row level security;
create policy invoices_select on public.invoices for select to authenticated using ((select public.is_member()));
create policy invoices_update on public.invoices for update to authenticated using ((select public.is_member())) with check ((select public.is_member()));
-- inserts only through save_invoice(); no delete policy: invoices are voided, never deleted
create policy invoice_lines_select on public.invoice_lines for select to authenticated using ((select public.is_member()));

-- Number, year and sequence can never change
create or replace function public.invoices_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.invoice_no is distinct from old.invoice_no or new.year is distinct from old.year or new.seq is distinct from old.seq then
    raise exception 'Invoice number cannot be changed';
  end if;
  if old.status in ('paid','void') and (to_jsonb(new) - 'updated_at') is distinct from (to_jsonb(old) - 'updated_at') then
    raise exception 'A % invoice can no longer be changed', old.status;
  end if;
  return new;
end $$;
revoke execute on function public.invoices_guard() from public, anon, authenticated;
create trigger invoices_guard before update on public.invoices for each row execute function public.invoices_guard();
create trigger audit_invoices after insert or update on public.invoices for each row execute function public.audit_trigger();

-- Create / edit an invoice. Numbers are assigned here, atomically, so they can never repeat.
create or replace function public.save_invoice(p_id uuid, p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := p_id; v_date date; v_year int; v_seq int; v_old public.invoices%rowtype;
  l jsonb; i int := 0; v_sub numeric(14,2) := 0; v_pct numeric(5,2); v_svc numeric(14,2); v_disc numeric(14,2);
  v_type text; v_amt numeric(14,2);
begin
  if not public.is_member() then raise exception 'Not authorised'; end if;
  v_date := coalesce(nullif(p->>'invoice_date','')::date, public.sg_today());
  v_pct  := coalesce(nullif(p->>'service_pct','')::numeric, 10);
  v_disc := coalesce(nullif(p->>'discount','')::numeric, 0);

  for l in select * from jsonb_array_elements(coalesce(p->'lines', '[]'::jsonb)) loop
    if coalesce(l->>'line_type','priced') = 'priced' then
      v_sub := v_sub + coalesce(nullif(l->>'amount','')::numeric, 0);
    end if;
  end loop;
  v_svc := round(v_sub * v_pct / 100, 2);
  if v_disc > v_sub + v_svc then raise exception 'Discount cannot exceed the invoice amount'; end if;

  if v_id is null then
    v_year := extract(year from v_date)::int;
    insert into public.invoice_counters (year, last_no) values (v_year, 1)
      on conflict (year) do update set last_no = public.invoice_counters.last_no + 1
      returning last_no into v_seq;
    insert into public.invoices (invoice_no, year, seq, invoice_date, client_company, yacht_name)
      values (v_year || ' - ' || v_seq, v_year, v_seq, v_date, coalesce(p->>'client_company','?'), coalesce(p->>'yacht_name','?'))
      returning id into v_id;
  else
    select * into v_old from public.invoices where id = v_id for update;
    if not found then raise exception 'Invoice not found'; end if;
    if v_old.status in ('paid','void') then raise exception 'A % invoice can no longer be edited', v_old.status; end if;
  end if;

  update public.invoices set
    invoice_date = v_date,
    client_company = btrim(p->>'client_company'),
    client_address = nullif(btrim(p->>'client_address'), ''),
    client_contact = nullif(btrim(p->>'client_contact'), ''),
    client_mobile  = nullif(btrim(p->>'client_mobile'), ''),
    client_email   = nullif(btrim(p->>'client_email'), ''),
    client_ref     = nullif(btrim(p->>'client_ref'), ''),
    yacht_id       = nullif(p->>'yacht_id','')::uuid,
    yacht_name     = btrim(p->>'yacht_name'),
    charter_date   = nullif(p->>'charter_date','')::date,
    start_time     = nullif(p->>'start_time','')::time,
    end_time       = nullif(p->>'end_time','')::time,
    hours          = nullif(p->>'hours','')::numeric,
    guests         = nullif(p->>'guests','')::int,
    service_pct    = v_pct, subtotal = v_sub, service_amount = v_svc, discount = v_disc,
    total          = v_sub + v_svc - v_disc,
    notes          = nullif(btrim(p->>'notes'), '')
  where id = v_id;

  delete from public.invoice_lines where invoice_id = v_id;
  for l in select * from jsonb_array_elements(coalesce(p->'lines', '[]'::jsonb)) loop
    i := i + 1;
    v_type := coalesce(l->>'line_type','priced');
    v_amt := case when v_type = 'priced' then nullif(l->>'amount','')::numeric else null end;
    insert into public.invoice_lines (invoice_id, position, line_type, description, quantity, amount)
    values (v_id, i, v_type, btrim(l->>'description'), nullif(btrim(l->>'quantity'), ''), v_amt);
  end loop;
  return v_id;
end $$;
revoke execute on function public.save_invoice(uuid, jsonb) from public, anon;
grant execute on function public.save_invoice(uuid, jsonb) to authenticated;

-- Admin: set the last number already used for a year (never below what the system issued)
create or replace function public.set_invoice_counter(p_year int, p_last int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Only admins can change the invoice counter'; end if;
  if p_last < coalesce((select max(seq) from public.invoices where year = p_year), 0) then
    raise exception 'Counter cannot be lower than the highest number already issued by this app';
  end if;
  insert into public.invoice_counters (year, last_no) values (p_year, p_last)
    on conflict (year) do update set last_no = excluded.last_no;
end $$;
revoke execute on function public.set_invoice_counter(int, int) from public, anon;
grant execute on function public.set_invoice_counter(int, int) to authenticated;
