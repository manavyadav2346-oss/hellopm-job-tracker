-- Additive change: preparation inherits the application's existing owner-only RLS.
-- Apply once in Supabase SQL Editor before testing cloud preparation saves.
alter table public.applications
  add column if not exists preparation jsonb;
alter table public.applications
  add constraint application_preparation_is_object
  check (preparation is null or jsonb_typeof(preparation) = 'object');
