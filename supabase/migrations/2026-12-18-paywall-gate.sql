-- بوابة الاشتراك: المحتوى والملفات وأسئلة الامتحانات بتتقفل على مستوى الداتابيز
-- مش على مستوى الواجهة. الطالب من غير اشتراك مفعّل مبيقراش الدرس ولا ملفه ولا
-- كويزه ولا أسئلة الامتحان؛ والدرس المجاني بيفضل مفتوح للكل.
-- إضافي بالكامل: بيغيّر سياسات القراءة بس. التراجع في نفس المجلد.

begin;

-- ١) اشتراك فعّال على كورس (شهر مدفوع أو تفعيل كورس كامل)
create or replace function public.has_course_subscription(p_course uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select auth.uid() is not null and (
    public.is_admin()
    or exists (
      select 1 from public.course_access a
      join public.courses c on c.id = a.course_id
      where a.user_id = auth.uid()
        and a.course_id = p_course
        and (c.access_days is null or a.granted_at + make_interval(days => c.access_days) > now())
    )
    or exists (
      select 1 from public.student_month_access m
      where m.user_id = auth.uid()
        and m.course_id = p_course
        and m.starts_at <= now()
        and m.expires_at > now()
    )
  );
$$;

-- ٢) اشتراك بيغطي وحدة معيّنة (الشهور: وحدة ١+٢ = شهر ١، ٣+٤ = شهر ٢، ٥+٦ = شهر ٣)
create or replace function public.has_unit_subscription(p_course uuid, p_unit integer)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select public.is_admin()
    or public.has_course_subscription(p_course)
    or exists (
      select 1 from public.student_month_access m
      where m.user_id = auth.uid()
        and m.course_id = p_course
        and p_unit between 1 and 6
        and m.month_no = ((p_unit + 1) / 2)::smallint
        and m.starts_at <= now()
        and m.expires_at > now()
    );
$$;

-- ٣) اشتراك بيغطي امتحان (عن طريق وحدة البنك أو كورس الصف)
create or replace function public.has_exam_subscription(p_exam uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select public.is_admin() or exists (
    select 1
    from public.exams e
    join public.courses c on c.grade = e.grade and c.published
    where e.id = p_exam
      and public.has_unit_subscription(c.id, coalesce(e.bank_unit, 1))
  );
$$;

-- ٤) الدروس: القراءة بقت على الاشتراك (المجاني مفتوح)
drop policy if exists "Students read own grade lessons" on public.lessons;
create policy "Students read own grade lessons" on public.lessons
  for select to authenticated
  using (
    published
    and exists (
      select 1 from public.courses c
      where c.id = lessons.course_id
        and c.published
        and c.requires_code = false
        and c.grade = (select p.grade from public.profiles p where p.id = auth.uid())
    )
    and (is_free or public.has_unit_subscription(lessons.course_id, coalesce(lessons.unit, 1)))
  );

-- ٥) ملفات الدروس
drop policy if exists "Students read accessible lesson files" on public.lesson_files;
create policy "Students read accessible lesson files" on public.lesson_files
  for select to authenticated
  using (
    exists (
      select 1 from public.lessons l
      join public.courses c on c.id = l.course_id
      where l.id = lesson_files.lesson_id
        and l.published and c.published
        and (l.is_free or public.has_unit_subscription(l.course_id, coalesce(l.unit, 1)))
        and (c.grade = (select p.grade from public.profiles p where p.id = auth.uid())
             or c.grade = 'skills')
    )
  );

-- ٦) كويز الدرس
drop policy if exists "Students read quiz questions for published lessons" on public.lesson_quiz_questions;
create policy "Students read quiz questions for published lessons" on public.lesson_quiz_questions
  for select to authenticated
  using (
    exists (
      select 1 from public.lessons l
      join public.courses c on c.id = l.course_id
      where l.id = lesson_quiz_questions.lesson_id
        and l.published and c.published
        and (l.is_free or public.has_unit_subscription(l.course_id, coalesce(l.unit, 1)))
        and (c.grade = (select p.grade from public.profiles p where p.id = auth.uid())
             or c.grade = 'skills')
    )
  );

-- ٧) الامتحانات وأسئلتها
drop policy if exists "Students read available grade exams" on public.exams;
create policy "Students read available grade exams" on public.exams
  for select to authenticated
  using (
    published
    and grade = (select p.grade from public.profiles p where p.id = auth.uid())
    and (opens_at is null or opens_at <= now())
    and (closes_at is null or closes_at > now())
    and public.has_exam_subscription(exams.id)
  );

drop policy if exists "Students read available exam questions" on public.exam_questions;
create policy "Students read available exam questions" on public.exam_questions
  for select to authenticated
  using (
    exists (
      select 1 from public.exams e
      where e.id = exam_questions.exam_id
        and e.published
        and e.grade = (select p.grade from public.profiles p where p.id = auth.uid())
        and public.has_exam_subscription(e.id)
    )
  );

-- ٨) سياسات قديمة كانت بتفتح نفس الجداول من غير شرط اشتراك (RLS بيجمع بالـOR)
drop policy if exists "Approved students only" on public.lessons;
drop policy if exists "Students read activated course lessons" on public.lessons;
drop policy if exists "Monthly subscription gate lessons" on public.lessons;
drop policy if exists "Approved students only" on public.lesson_files;
drop policy if exists "Locked lessons hide their files" on public.lesson_files;
drop policy if exists "Monthly subscription gate lesson files" on public.lesson_files;
drop policy if exists "Approved students only" on public.lesson_quiz_questions;
drop policy if exists "Monthly subscription gate quiz questions" on public.lesson_quiz_questions;
drop policy if exists "Approved students only" on public.exams;
drop policy if exists "Monthly subscription gate official exams" on public.exams;
drop policy if exists "Students read upcoming grade exams" on public.exams;
drop policy if exists "Approved students only" on public.exam_questions;
drop policy if exists "Monthly subscription gate official exam questions" on public.exam_questions;

commit;
