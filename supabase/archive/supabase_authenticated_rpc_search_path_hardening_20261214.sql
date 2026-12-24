-- Englirise Supabase security hardening
-- Applied to live Supabase project on 2026-12-14.
-- Function bodies were inspected; application objects are schema-qualified.
-- These changes do not alter function grants, business logic, or student data.

alter function public.record_exam_answers(uuid, jsonb) set search_path = '';
alter function public.set_assistant_area(uuid, text, boolean) set search_path = '';
alter function public.set_assistant_grade(uuid, text, boolean) set search_path = '';
alter function public.revert_grade(bigint) set search_path = '';
alter function public.renew_course_access(uuid, uuid) set search_path = '';
