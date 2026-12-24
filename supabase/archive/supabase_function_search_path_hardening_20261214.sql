-- Englirise security hardening — 2026-12-14
-- Pin SECURITY DEFINER functions to an empty search_path.
-- All application objects referenced by these functions are schema-qualified.
-- This changes function configuration only; no rows, grants, or policies are changed.
-- Applied directly to the live Supabase project and verified via pg_proc.proconfig.

alter function public.student_points(uuid) set search_path = '';
alter function public.my_points_balance() set search_path = '';
alter function public.redeem_reward(uuid) set search_path = '';

alter function public.course_top3(uuid) set search_path = '';
alter function public.parent_attendance(uuid) set search_path = '';
alter function public.parent_detail(uuid) set search_path = '';
alter function public.parent_progress(uuid) set search_path = '';

-- Verification:
-- select p.proname, p.proconfig
-- from pg_proc p join pg_namespace n on n.oid = p.pronamespace
-- where n.nspname = 'public'
--   and p.proname in (
--     'student_points','my_points_balance','redeem_reward',
--     'course_top3','parent_attendance','parent_detail','parent_progress'
--   );
