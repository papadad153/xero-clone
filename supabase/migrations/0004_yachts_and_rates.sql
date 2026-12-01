-- A supplier can own several yachts; each yacht has headcount-tier pricing.
create table public.yachts (
  id            uuid primary key default gen_random_uuid(),
  supplier_id   uuid not null references public.suppliers (id) on delete cascade,
  name          text not null check (length(btrim(name)) > 0),
  max_pax       int check (max_pax > 0),
  base_hours    numeric(4,1) check (base_hours > 0),
  is_active     boolean not null default true,
  notes         text,
  created_by    uuid default auth.uid() references auth.users (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index yachts_supplier_idx on public.yachts (supplier_id);
create trigger yachts_updated_at before update on public.yachts
  for each row execute function public.set_updated_at();

create table public.yacht_rates (
  id            uuid primary key default gen_random_uuid(),
  yacht_id      uuid not null references public.yachts (id) on delete cascade,
  min_pax       int not null check (min_pax >= 0),
  max_pax       int not null,
  weekday_rate  numeric(12,2) check (weekday_rate >= 0),
  weekend_rate  numeric(12,2) check (weekend_rate >= 0),
  holiday_rate  numeric(12,2) check (holiday_rate >= 0),
  check (max_pax >= min_pax)
);
create index yacht_rates_yacht_idx on public.yacht_rates (yacht_id, min_pax);

alter table public.yachts enable row level security;
alter table public.yacht_rates enable row level security;
create policy yachts_all on public.yachts for all to authenticated
  using ((select public.is_member())) with check ((select public.is_member()));
create policy yacht_rates_all on public.yacht_rates for all to authenticated
  using ((select public.is_member())) with check ((select public.is_member()));

create trigger audit_yachts after insert or update or delete on public.yachts
  for each row execute function public.audit_trigger();

-- Atomic save: yacht row + full replacement of its tiers.
create or replace function public.save_yacht(
  p_id uuid, p_supplier uuid, p_name text, p_max_pax int, p_base_hours numeric, p_rates jsonb)
returns uuid language plpgsql set search_path = '' as $$
declare v_id uuid := p_id; r jsonb;
begin
  if not public.is_member() then raise exception 'Not authorised'; end if;
  if v_id is null then
    insert into public.yachts (supplier_id, name, max_pax, base_hours)
    values (p_supplier, p_name, p_max_pax, p_base_hours) returning id into v_id;
  else
    update public.yachts set name = p_name, max_pax = p_max_pax, base_hours = p_base_hours where id = v_id;
    if not found then raise exception 'Yacht not found'; end if;
    delete from public.yacht_rates where yacht_id = v_id;
  end if;
  for r in select * from jsonb_array_elements(coalesce(p_rates, '[]'::jsonb)) loop
    insert into public.yacht_rates (yacht_id, min_pax, max_pax, weekday_rate, weekend_rate, holiday_rate)
    values (v_id, (r->>'min')::int, (r->>'max')::int,
      nullif(r->>'wd','')::numeric, nullif(r->>'we','')::numeric, nullif(r->>'ph','')::numeric);
  end loop;
  return v_id;
end $$;
