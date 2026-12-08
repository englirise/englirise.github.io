-- Rollback for supabase_student_notes.sql
-- Removes only what that migration added.
drop policy if exists "Admins delete own student notes" on public.student_notes;
drop policy if exists "Admins write student notes" on public.student_notes;
drop policy if exists "Admins read student notes" on public.student_notes;
drop table if exists public.student_notes;
