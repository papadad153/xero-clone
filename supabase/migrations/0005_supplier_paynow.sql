alter table public.suppliers
  add column paynow_type text check (paynow_type in ('UEN','MOBILE')),
  add column paynow_value text,
  add constraint paynow_pair check ((paynow_type is null) = (paynow_value is null)),
  add constraint paynow_format check (
    paynow_type is null
    or (paynow_type = 'UEN' and paynow_value ~ '^[A-Z0-9]{8,10}$')
    or (paynow_type = 'MOBILE' and paynow_value ~ '^[89][0-9]{7}$'));
