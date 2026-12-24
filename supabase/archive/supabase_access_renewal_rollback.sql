-- Undo supabase_access_renewal.sql.
-- Removes the renew function and its log table. course_access rows keep whatever
-- granted_at the last renewal set, so no student loses access by running this.

drop function if exists public.renew_course_access(uuid, uuid);
drop table if exists public.access_renewals;
