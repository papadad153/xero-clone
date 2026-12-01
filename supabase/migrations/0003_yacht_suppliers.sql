-- Suppliers become yachts: extra profile fields; bank details may be blank until filled in.
alter table public.suppliers
  alter column bank_name drop not null,
  alter column bank_bic drop not null,
  alter column account_number drop not null,
  alter column account_name drop not null;

alter table public.suppliers
  add column alias text, add column capacity int, add column availability_calendar text,
  add column calendar_name text, add column wa_chat text, add column company_name text,
  add column berth text, add column pet_friendly text, add column gst text,
  add column commission_pct numeric(5,2) check (commission_pct between 0 and 100),
  add column meet_up_point text, add column captain_contact text, add column address text;

alter table public.suppliers add column bank_complete boolean generated always as (
  bank_name is not null and bank_bic is not null and account_number is not null and account_name is not null) stored;

-- A payment can only be created once the supplier's bank details are complete.
create or replace function public.payments_a_bank_check()
returns trigger language plpgsql set search_path = '' as $$
declare v_sup public.suppliers%rowtype;
begin
  select s.* into v_sup from public.bills b join public.suppliers s on s.id = b.supplier_id where b.id = new.bill_id;
  if found and not v_sup.bank_complete then
    raise exception 'Supplier % has no complete bank details yet. Add them under Suppliers first.', v_sup.name;
  end if;
  return new;
end $$;
revoke execute on function public.payments_a_bank_check() from public, anon, authenticated;
create trigger payments_a_bank_check before insert on public.payments
  for each row execute function public.payments_a_bank_check();
