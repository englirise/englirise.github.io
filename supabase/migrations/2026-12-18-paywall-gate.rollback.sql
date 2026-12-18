-- تراجع: رجوع سياسات القراءة القديمة (بدون شرط الاشتراك)
begin;

drop policy if exists "Students read own grade lessons" on public.lessons;
create policy "Students read own grade lessons" on public.lessons
  for select to authenticated
  using (published and exists (
    select 1 from public.courses c
    where c.id = lessons.course_id and c.published and c.requires_code = false
      and c.grade = (select p.grade from public.profiles p where p.id = auth.uid())));

drop policy if exists "Students read accessible lesson files" on public.lesson_files;
create policy "Students read accessible lesson files" on public.lesson_files
  for select to authenticated
  using (exists (
    select 1 from public.lessons l join public.courses c on c.id = l.course_id
    where l.id = lesson_files.lesson_id and l.published and c.published
      and (c.grade = (select p.grade from public.profiles p where p.id = auth.uid()) or c.grade = 'skills')));

drop policy if exists "Students read quiz questions for published lessons" on public.lesson_quiz_questions;
create policy "Students read quiz questions for published lessons" on public.lesson_quiz_questions
  for select to authenticated
  using (exists (
    select 1 from public.lessons l join public.courses c on c.id = l.course_id
    where l.id = lesson_quiz_questions.lesson_id and l.published and c.published
      and (c.grade = (select p.grade from public.profiles p where p.id = auth.uid()) or c.grade = 'skills')));

drop policy if exists "Students read available grade exams" on public.exams;
create policy "Students read available grade exams" on public.exams
  for select to authenticated
  using (published
    and grade = (select p.grade from public.profiles p where p.id = auth.uid())
    and (opens_at is null or opens_at <= now())
    and (closes_at is null or closes_at > now()));

drop policy if exists "Students read available exam questions" on public.exam_questions;
create policy "Students read available exam questions" on public.exam_questions
  for select to authenticated
  using (exists (
    select 1 from public.exams e
    where e.id = exam_questions.exam_id and e.published
      and e.grade = (select p.grade from public.profiles p where p.id = auth.uid())));

drop function if exists public.has_exam_subscription(uuid);
drop function if exists public.has_unit_subscription(uuid, integer);
drop function if exists public.has_course_subscription(uuid);
commit;
