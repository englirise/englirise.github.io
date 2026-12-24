-- Englirise Supabase security hardening
-- Applied directly to the live project on 2026-12-14.
-- All referenced application objects in these function bodies are schema-qualified.
-- Verification: pg_proc.proconfig reports search_path="" for all six functions.

alter function public.parent_week(uuid) set search_path = '';
alter function public.verify_certificate(text) set search_path = '';
alter function public.public_stats() set search_path = '';
alter function public.public_unit_list(text) set search_path = '';
alter function public.public_unit(text, smallint) set search_path = '';
alter function public.public_pricing() set search_path = '';
