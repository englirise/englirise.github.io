-- Englirise rollback for supabase_review_certificates.sql
-- How to run: Supabase > SQL Editor > New query > paste this whole file > Run.
-- Removes exactly what that file added: the three new tables and the six new
-- functions. Nothing else is touched. Certificate serials and review progress
-- are lost, so export them first if you want to keep them.

drop function if exists public.review_answer(uuid, integer);
drop function if exists public.review_sync();
drop function if exists public.issue_certificate(uuid);
drop function if exists public.verify_certificate(text);
drop function if exists public.parent_week(uuid);

drop table if exists public.review_items;
drop table if exists public.certificates;
drop table if exists public.parent_report_log;
