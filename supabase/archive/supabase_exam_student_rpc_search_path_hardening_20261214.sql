-- Englirise: additional SECURITY DEFINER search_path hardening
-- Applied and verified on 2026-12-14.
-- Only function execution environment changed; no grants, policies, business logic,
-- student records, grades, or exam answers were modified.
--
-- Definitions were reviewed to confirm application objects are schema-qualified
-- (public.* / auth.*) and no temporary-schema lookup is required.

alter function public.admin_allow_exam_retry(uuid) set search_path = '';
alter function public.has_grade(text) set search_path = '';
alter function public.my_exam_mistakes() set search_path = '';
alter function public.profile_grade(uuid) set search_path = '';
alter function public.question_grade(uuid) set search_path = '';
alter function public.review_answer(uuid, integer) set search_path = '';
alter function public.review_answer(uuid, boolean) set search_path = '';
alter function public.grade_points_board(integer) set search_path = '';
alter function public.my_grade_rank() set search_path = '';
alter function public.weekly_top_students() set search_path = '';

-- Verification:
-- select p.oid::regprocedure, p.proconfig
-- from pg_proc p join pg_namespace n on n.oid = p.pronamespace
-- where n.nspname = 'public' and p.prosecdef
--   and p.proname in ('admin_allow_exam_retry','has_grade','my_exam_mistakes',
--     'profile_grade','question_grade','review_answer','grade_points_board',
--     'my_grade_rank','weekly_top_students');
-- Expected: every overload listed above has proconfig = {"search_path=\"\""}.
