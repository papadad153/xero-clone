-- Per-yacht paid add-ons (jet ski, giant slide, ...). Applied to the live DB as "yacht_addons".
create table public.yacht_addons (
  id         uuid primary key default gen_random_uuid(),
  yacht_id   uuid not null references public.yachts (id) on delete cascade,
  position   int not null default 0,
  name       text not null check (length(btrim(name)) > 0),
  unit_label text not null default '1 Unit',
  price      numeric(12,2) check (price >= 0)
);
create index yacht_addons_yacht_idx on public.yacht_addons (yacht_id, position);
alter table public.yacht_addons enable row level security;
create policy yacht_addons_all on public.yacht_addons for all to authenticated
  using ((select public.is_member())) with check ((select public.is_member()));
-- save_yacht() extended with p_addons (see live DB definition)
