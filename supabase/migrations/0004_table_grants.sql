-- LabelCheck migration 0004: explicit Postgres table & schema grants for Supabase API roles.
-- Ensures service_role (Secret key / service_role JWT) has full table access even on
-- projects where SQL Editor default privileges do not auto-grant public tables to service_role.

grant usage on schema public to anon, authenticated, service_role;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all routines in schema public to service_role;

grant select on table public.products to anon, authenticated;
grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, delete on table public.scan_history to authenticated;

revoke all on table public.corrections from anon, authenticated;
revoke all on table public.ocr_cache from anon, authenticated;
revoke all on table public.ocr_usage_logs from anon, authenticated;
