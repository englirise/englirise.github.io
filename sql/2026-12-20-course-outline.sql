-- 1) outline عام للكورس: عناوين الوحدات والدروس وعدد الملفات والتدريبات، من غير
--    أي روابط ملفات ولا فيديوهات ولا كلمات. بيتستخدم عشان الطالب اللي مش مشترك
--    يشوف عناوين كل الدروس وعددها زي الزائر، والمحتوى نفسه يفضل مقفول في الداتابيز.
create or replace function public.course_outline(p_grade text)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $function$
  with c as (
    select id, title, grade from public.courses where published = true and grade = p_grade
  ), l as (
    select l.id, l.course_id, l.title, l.position, l.unit, l.has_video,
           coalesce(l.is_free, false) as is_free, l.grp, l.created_at
    from public.lessons l
    where l.published = true and l.course_id in (select id from c)
  )
  select jsonb_build_object(
    'grade', p_grade,
    'courses', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title) order by c.title) from c), '[]'::jsonb),
    'lessons', coalesce((
      select jsonb_agg(to_jsonb(l) order by l.position) from l), '[]'::jsonb),
    'file_counts', coalesce((
      select jsonb_object_agg(x.lesson_id::text, x.n)
      from (select f.lesson_id, count(*) as n from public.lesson_files f
            where f.lesson_id in (select id from l) group by 1) x), '{}'::jsonb),
    'quiz_counts', coalesce((
      select jsonb_object_agg(x.lesson_id::text, x.n)
      from (select q.lesson_id, count(*) as n from public.lesson_quiz_questions q
            where q.lesson_id in (select id from l) group by 1) x), '{}'::jsonb)
  );
$function$;

revoke all on function public.course_outline(text) from public;
grant execute on function public.course_outline(text) to anon, authenticated;

-- 2) course_grade_bundle كان بيرجّع روابط ملفات كل الدروس وكلمات المنهج لأي حد
--    حتى الزائر (SECURITY DEFINER). اتقفل: بقى outline بس، من غير روابط ولا كلمات،
--    فأي استخدام قديم ليه يرجع للمسار العادي المقفول بـ RLS.
create or replace function public.course_grade_bundle(p_grade text)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $function$
  with c as (
    select id, title, description, position, grade from public.courses
    where published = true and grade = p_grade
  ), l as (
    select id, course_id, title, position, unit, created_at, has_video, grp
    from public.lessons where published = true and course_id in (select id from c)
  )
  select jsonb_build_object(
    'courses', coalesce((select jsonb_agg(to_jsonb(c) order by c.position) from c), '[]'::jsonb),
    'lessons', coalesce((select jsonb_agg(to_jsonb(l) order by l.position) from l), '[]'::jsonb),
    'lesson_files', '[]'::jsonb,
    'quiz_counts', coalesce((
      select jsonb_object_agg(q.lesson_id::text, q.n)
      from (select lesson_id, count(*) as n from public.lesson_quiz_questions
            where lesson_id in (select id from l) group by lesson_id) q), '{}'::jsonb),
    'exams', coalesce((
      select jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'published', e.published,
        'opens_at', e.opens_at, 'duration_minutes', e.duration_minutes, 'description', e.description))
      from public.exams e where e.grade = p_grade and e.published = true), '[]'::jsonb),
    'assignments', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'due_at', a.due_at,
        'published', a.published, 'description', a.description))
      from public.assignments a where a.grade = p_grade and a.published = true), '[]'::jsonb),
    'vocab', '[]'::jsonb
  );
$function$;

revoke all on function public.course_grade_bundle(text) from public;
grant execute on function public.course_grade_bundle(text) to anon, authenticated;

notify pgrst, 'reload schema';
