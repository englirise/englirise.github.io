-- Englirise batch 3: language-skills track (listening, reading, writing, speaking), separate from the grade courses.
-- ADDITIVE: no existing course, lesson or student changes. A skills course is a normal course row with
-- grade = 'skills' and a skill name. Because every existing rule compares course grade with the student's
-- grade, skills courses never show up in grade course lists. Two NEW read policies let any signed-in student
-- read the lessons and lesson files of PUBLISHED skills courses.
-- Rollback: supabase_skills_track_rollback.sql

do $$
declare r record;
begin
  for r in select conname from pg_constraint
           where conrelid = 'public.courses'::regclass and contype = 'c'
             and pg_get_constraintdef(oid) ilike '%grade10%' loop
    execute format('alter table public.courses drop constraint %I', r.conname);
  end loop;
end $$;
alter table public.courses add constraint courses_grade_check
  check (grade = any (array['grade10', 'grade11', 'grade12', 'skills']));

alter table public.courses add column if not exists skill text
  check (skill is null or skill in ('listening', 'reading', 'writing', 'speaking'));

drop policy if exists "Students read skills track lessons" on public.lessons;
create policy "Students read skills track lessons" on public.lessons
  for select to authenticated
  using (published and exists (
    select 1 from public.courses c
    where c.id = lessons.course_id and c.published and c.grade = 'skills'));

drop policy if exists "Students read skills track lesson files" on public.lesson_files;
create policy "Students read skills track lesson files" on public.lesson_files
  for select to authenticated
  using (exists (
    select 1 from public.lessons l join public.courses c on c.id = l.course_id
    where l.id = lesson_files.lesson_id and l.published and c.published and c.grade = 'skills'));
