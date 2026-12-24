-- Undo supabase_skills_track.sql.
-- First delete any skills courses (their lessons go with them), or the grade rule below will refuse to come back:
--   delete from public.courses where grade = 'skills';
drop policy if exists "Students read skills track lessons" on public.lessons;
drop policy if exists "Students read skills track lesson files" on public.lesson_files;
alter table public.courses drop column if exists skill;
alter table public.courses drop constraint if exists courses_grade_check;
alter table public.courses add constraint courses_grade_check
  check (grade = any (array['grade10', 'grade11', 'grade12']));
