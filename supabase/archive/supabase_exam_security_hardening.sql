-- Englirise security hardening after exam-management rollout.
-- The profile-grade trigger remains in place; fix its search_path and prevent
-- direct RPC execution of the auth.users trigger function.

alter function public.protect_profile_grade() set search_path = pg_catalog;
revoke all on function public.handle_new_user() from public, anon, authenticated;
