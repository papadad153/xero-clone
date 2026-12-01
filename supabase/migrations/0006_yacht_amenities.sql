-- Per-yacht complimentary items / amenities (shown on invoices as "Complimentary").
create table public.yacht_amenities (
  id        uuid primary key default gen_random_uuid(),
  yacht_id  uuid not null references public.yachts (id) on delete cascade,
  position  int not null default 0,
  name      text not null check (length(btrim(name)) > 0),
  quantity  text not null default '1 Unit'
);
create index yacht_amenities_yacht_idx on public.yacht_amenities (yacht_id, position);
alter table public.yacht_amenities enable row level security;
create policy yacht_amenities_all on public.yacht_amenities for all to authenticated
  using ((select public.is_member())) with check ((select public.is_member()));

drop function public.save_yacht(uuid, uuid, text, int, numeric, jsonb);
create or replace function public.save_yacht(
  p_id uuid, p_supplier uuid, p_name text, p_max_pax int, p_base_hours numeric,
  p_rates jsonb, p_amenities jsonb)
returns uuid language plpgsql set search_path = '' as $$
declare v_id uuid := p_id; r jsonb; i int := 0;
begin
  if not public.is_member() then raise exception 'Not authorised'; end if;
  if v_id is null then
    insert into public.yachts (supplier_id, name, max_pax, base_hours)
    values (p_supplier, p_name, p_max_pax, p_base_hours) returning id into v_id;
  else
    update public.yachts set name = p_name, max_pax = p_max_pax, base_hours = p_base_hours where id = v_id;
    if not found then raise exception 'Yacht not found'; end if;
    delete from public.yacht_rates where yacht_id = v_id;
    delete from public.yacht_amenities where yacht_id = v_id;
  end if;
  for r in select * from jsonb_array_elements(coalesce(p_rates, '[]'::jsonb)) loop
    insert into public.yacht_rates (yacht_id, min_pax, max_pax, weekday_rate, weekend_rate, holiday_rate)
    values (v_id, (r->>'min')::int, (r->>'max')::int,
      nullif(r->>'wd','')::numeric, nullif(r->>'we','')::numeric, nullif(r->>'ph','')::numeric);
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_amenities, '[]'::jsonb)) loop
    i := i + 1;
    insert into public.yacht_amenities (yacht_id, position, name, quantity)
    values (v_id, i, btrim(r->>'name'), coalesce(nullif(btrim(r->>'qty'), ''), '1 Unit'));
  end loop;
  return v_id;
end $$;
