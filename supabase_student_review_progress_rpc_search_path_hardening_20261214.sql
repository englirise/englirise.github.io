-- Englirise: student review and progress RPC search_path hardening
-- Applied and verified on 2026-12-14.
-- Only function execution environment changed; no grants, policies, business logic,
-- student records, grades, or exam answers were modified.
-- Definitions were reviewed to confirm application objects are schema-qualified.

alter function public.review_due(integer) set search_path = '';
alter function public.review_sync() set search_path = '';
alter function public.top_wrong_questions(integer) set search_path = '';
alter function public.weekly_challenge_board() set search_path = '';
alter function public.weekly_snapshot() set search_path = '';

-- Verify proconfig = {"search_path=\"\""} for all five functions.
