-- =====================================================================
-- Team task board + Lead-to-charter procedure (Sales & Operations)
-- =====================================================================

create type public.task_status   as enum ('todo', 'doing', 'done');
create type public.task_priority as enum ('low', 'medium', 'high', 'urgent');
create type public.team_name     as enum ('sales', 'operations');
create type public.lead_source   as enum ('lead_connector', 'website', 'whatsapp', 'referral', 'other');
create type public.deal_stage    as enum ('new', 'quoted', 'won', 'confirmed', 'completed', 'lost');

-- ---------- Deals (one lead → one charter) ----------
create table public.deals (
  id                uuid primary key default gen_random_uuid(),
  client_name       text not null check (length(btrim(client_name)) > 0),
  client_phone      text,
  client_email      text,
  source            public.lead_source not null default 'whatsapp',
  lead_received_at  timestamptz not null default now(),
  charter_date      date,
  yacht             text,
  pax               integer check (pax is null or pax > 0),
  sales_rep_id      uuid references public.profiles (id) on delete set null,
  coo_owner_id      uuid references public.profiles (id) on delete set null,
  stage             public.deal_stage not null default 'new',
  notes             text,
  created_by        uuid default auth.uid() references auth.users (id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index deals_stage_idx on public.deals (stage, lead_received_at desc);

create trigger deals_updated_at before update on public.deals
  for each row execute function public.set_updated_at();

-- ---------- Tasks ----------
create table public.tasks (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (length(btrim(title)) > 0),
  description   text,
  status        public.task_status not null default 'todo',
  priority      public.task_priority not null default 'medium',
  team          public.team_name not null default 'operations',
  owner_id      uuid references public.profiles (id) on delete set null,
  due_at        timestamptz,
  deal_id       uuid references public.deals (id) on delete cascade,
  step_no       smallint,
  links         jsonb not null default '[]'::jsonb check (jsonb_typeof(links) = 'array'),
  position      double precision not null default extract(epoch from clock_timestamp()),
  completed_at  timestamptz,
  created_by    uuid default auth.uid() references auth.users (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint tasks_step_unique unique (deal_id, step_no)
);
create index tasks_board_idx on public.tasks (status, position);
create index tasks_owner_idx on public.tasks (owner_id);
create index tasks_deal_idx on public.tasks (deal_id, step_no);

create or replace function public.tasks_before()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') then
    new.completed_at := now();
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;
  return new;
end $$;

create trigger tasks_before before insert or update on public.tasks
  for each row execute function public.tasks_before();

create trigger audit_deals after insert or update or delete on public.deals for each row execute function public.audit_trigger();
create trigger audit_tasks after insert or update or delete on public.tasks for each row execute function public.audit_trigger();

-- ---------- Procedure template: create a lead and all its steps atomically ----------
create or replace function public.create_lead(
  p_client_name text,
  p_client_phone text,
  p_client_email text,
  p_source public.lead_source,
  p_lead_received_at timestamptz,
  p_charter_date date,
  p_yacht text,
  p_pax integer,
  p_sales_rep_id uuid,
  p_coo_owner_id uuid,
  p_notes text
) returns uuid language plpgsql set search_path = '' as $$
declare
  v_deal uuid;
  v_at   timestamptz := coalesce(p_lead_received_at, now());
  v_base double precision := extract(epoch from clock_timestamp());
  quote_sheet   constant text := 'https://docs.google.com/spreadsheets/d/18kWeFAB9uNd6gWQUu7jPujRSmK3wg91SjnfbVERdhqk/edit?gid=0#gid=0';
  revenue_sheet constant text := 'https://docs.google.com/spreadsheets/d/15PzM8jAP_q_c1VY5-vLH78gzRZnjnGPmI6lHasUmoLM/edit?gid=165539373#gid=165539373';
  invoice_dir   constant text := 'https://drive.google.com/drive/folders/1cEtYo_U-MqmbXL8AmydvP7817qkOP5Zh';
  wa            constant text := 'https://web.whatsapp.com/';
begin
  if not public.is_member() then raise exception 'Not authorised'; end if;

  insert into public.deals (client_name, client_phone, client_email, source, lead_received_at,
                            charter_date, yacht, pax, sales_rep_id, coo_owner_id, notes)
  values (btrim(p_client_name), nullif(btrim(p_client_phone), ''), nullif(btrim(p_client_email), ''), p_source, v_at,
          p_charter_date, nullif(btrim(p_yacht), ''), p_pax, p_sales_rep_id, p_coo_owner_id, nullif(btrim(p_notes), ''))
  returning id into v_deal;

  insert into public.tasks (deal_id, step_no, title, description, team, priority, owner_id, due_at, links, position) values
  (v_deal, 2, 'Contact client within 5 minutes',
     'Sales rep on duty to call / WhatsApp the client within 5 minutes of the lead coming in.',
     'sales', 'urgent', p_sales_rep_id, v_at + interval '5 minutes',
     jsonb_build_array(jsonb_build_object('label','WhatsApp Web','url',wa)), v_base + 2),
  (v_deal, 3, 'Send bare yacht + all-in quotations',
     'Follow up with both the bare yacht quotation and the all-in quotation.',
     'sales', 'high', p_sales_rep_id, null,
     jsonb_build_array(jsonb_build_object('label','Quotation sheet','url',quote_sheet)), v_base + 3),
  (v_deal, 4, 'Deal closed – soft-book yacht with captain / owner',
     'Soft-book the yacht with the yacht captain or owner in the WhatsApp group chat.',
     'sales', 'high', p_sales_rep_id, null,
     jsonb_build_array(jsonb_build_object('label','WhatsApp Web','url',wa)), v_base + 4),
  (v_deal, 5, 'Create client group chat and add +65 8879 3609',
     'Create a WhatsApp group with the client and add +65 8879 3609.',
     'sales', 'high', p_sales_rep_id, null,
     jsonb_build_array(jsonb_build_object('label','WhatsApp Web','url',wa)), v_base + 5),
  (v_deal, 6, 'Send billing information to invoicing group (COO team)',
     'Send the client''s billing details to the invoicing WhatsApp group for the COO team.',
     'sales', 'high', p_sales_rep_id, null,
     jsonb_build_array(jsonb_build_object('label','WhatsApp Web','url',wa)), v_base + 6),
  (v_deal, 7, 'Prepare invoice → sales rep confirms → send to client',
     'COO team prepares the invoice. Sales rep confirms the details are correct. COO team then sends it to the client in the group chat.',
     'operations', 'high', p_coo_owner_id, null, '[]'::jsonb, v_base + 7),
  (v_deal, 8, 'Payment received – issue receipt → sales rep confirms → send',
     'Once the client pays, COO team issues the receipt, sales rep confirms the details, then it is sent to the client.',
     'operations', 'high', p_coo_owner_id, null, '[]'::jsonb, v_base + 8),
  (v_deal, 9, 'Confirm yacht charter in the respective group chats',
     'COO team sends the charter details to the respective group chats to confirm the yacht charter.',
     'operations', 'high', p_coo_owner_id,
     case when p_charter_date is not null then (p_charter_date - 1)::timestamp at time zone 'Asia/Singapore' + interval '18 hours' end,
     jsonb_build_array(jsonb_build_object('label','WhatsApp Web','url',wa)), v_base + 9),
  (v_deal, 10, 'Order add-ons from vendors (e.g. EZBBQ)',
     'Place orders for additional add-ons (food, decor, etc.) in the respective vendor group chats.',
     'operations', 'medium', p_coo_owner_id, null,
     jsonb_build_array(jsonb_build_object('label','WhatsApp Web','url',wa)), v_base + 10),
  (v_deal, 11, 'Collect vendor invoices and record as bills',
     'Vendors should send an invoice after each order. Record each one in Bills so it can be approved and paid via UOB.',
     'operations', 'medium', p_coo_owner_id, null,
     jsonb_build_array(jsonb_build_object('label','New bill','url','/bills/new')), v_base + 11),
  (v_deal, 12, 'File invoices to revenue table and invoices folder',
     'File the vendor invoices into the revenue table and the invoices Drive folder.',
     'operations', 'medium', p_coo_owner_id, null,
     jsonb_build_array(jsonb_build_object('label','Revenue table','url',revenue_sheet),
                       jsonb_build_object('label','Invoices folder','url',invoice_dir)), v_base + 12);

  return v_deal;
end $$;

-- Reassigning a deal's sales rep / COO owner moves its open procedure tasks too
create or replace function public.deals_reassign()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.sales_rep_id is distinct from old.sales_rep_id then
    update public.tasks set owner_id = new.sales_rep_id
     where deal_id = new.id and team = 'sales' and status <> 'done'
       and owner_id is not distinct from old.sales_rep_id;
  end if;
  if new.coo_owner_id is distinct from old.coo_owner_id then
    update public.tasks set owner_id = new.coo_owner_id
     where deal_id = new.id and team = 'operations' and status <> 'done'
       and owner_id is not distinct from old.coo_owner_id;
  end if;
  return null;
end $$;

create trigger deals_reassign after update on public.deals
  for each row execute function public.deals_reassign();

-- ---------- RLS ----------
alter table public.deals enable row level security;
alter table public.tasks enable row level security;

create policy deals_select on public.deals for select to authenticated using ((select public.is_member()));
create policy deals_insert on public.deals for insert to authenticated with check ((select public.is_member()));
create policy deals_update on public.deals for update to authenticated using ((select public.is_member())) with check ((select public.is_member()));
create policy deals_delete on public.deals for delete to authenticated using ((select public.is_admin()));

create policy tasks_select on public.tasks for select to authenticated using ((select public.is_member()));
create policy tasks_insert on public.tasks for insert to authenticated with check ((select public.is_member()));
create policy tasks_update on public.tasks for update to authenticated using ((select public.is_member())) with check ((select public.is_member()));
create policy tasks_delete on public.tasks for delete to authenticated using ((select public.is_member()));

revoke all on public.deals, public.tasks from anon;
revoke execute on function public.tasks_before(), public.deals_reassign() from authenticated, anon, public;
revoke execute on function public.create_lead(text, text, text, public.lead_source, timestamptz, date, text, integer, uuid, uuid, text) from anon, public;
grant execute on function public.create_lead(text, text, text, public.lead_source, timestamptz, date, text, integer, uuid, uuid, text) to authenticated;

-- Live updates on the board for the whole team
alter publication supabase_realtime add table public.tasks;
