-- Rollback for supabase_account_selfservice.sql
-- Drops only what that file added. Student rows are untouched.

drop function if exists public.admin_delete_student(uuid);
drop function if exists public.student_email_matches(text, text);
drop function if exists public.change_my_phone(text);
drop function if exists public.normalize_eg_phone(text);

drop index if exists public.profiles_contact_email_idx;

alter table public.profiles drop constraint if exists profiles_contact_email_fmt;
alter table public.profiles drop column if exists contact_email;
