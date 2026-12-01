create or replace function public.get_invoice_counter(p_year int)
returns int language sql stable security definer set search_path = '' as $$
  select case when public.is_member() then coalesce((select last_no from public.invoice_counters where year = p_year), 0) end
$$;
revoke execute on function public.get_invoice_counter(int) from public, anon;
grant execute on function public.get_invoice_counter(int) to authenticated;
