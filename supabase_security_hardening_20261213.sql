-- Englirise security hardening
-- Applied to Supabase project muylazfwejossqxfxgis on 2026-12-13.
-- These statements restrict student-facing database privileges without changing student data.

-- Remove powerful table privileges from the authenticated student role.
REVOKE TRUNCATE, TRIGGER, REFERENCES ON ALL TABLES IN SCHEMA public FROM authenticated;

-- Use a minimal search_path for administrative SECURITY DEFINER functions.
ALTER FUNCTION public.admin_set_plan(text, text, text) SET search_path = pg_catalog;
ALTER FUNCTION public.admin_set_question_audio(uuid, text, integer) SET search_path = pg_catalog;
ALTER FUNCTION public.admin_set_unit_page(text, smallint, text, text[]) SET search_path = pg_catalog;

-- Scheduled publishing must be run by the system, not by arbitrary signed-in users.
REVOKE EXECUTE ON FUNCTION public.publish_due() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publish_due() TO postgres;

-- Verification:
-- SELECT has_function_privilege('authenticated','public.publish_due()','EXECUTE');
-- SELECT has_function_privilege('anon','public.publish_due()','EXECUTE');
-- Both must return false.
