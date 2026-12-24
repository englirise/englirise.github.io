CREATE OR REPLACE FUNCTION public.course_grade_bundle(p_grade text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with c as (
    select id, title, description, position, grade
    from public.courses
    where published = true and grade = p_grade
  ),
  l as (
    select id, course_id, title, position, unit, created_at, has_video, grp
    from public.lessons
    where published = true and course_id in (select id from c)
  )
  select jsonb_build_object(
    'courses', coalesce((select jsonb_agg(to_jsonb(c) order by c.position) from c), '[]'::jsonb),
    'lessons', coalesce((select jsonb_agg(to_jsonb(l) order by l.position) from l), '[]'::jsonb),
    'lesson_files', coalesce((
      select jsonb_agg(jsonb_build_object('id', f.id, 'lesson_id', f.lesson_id, 'title', f.title, 'url', f.url, 'position', f.position) order by f.position)
      from public.lesson_files f where f.lesson_id in (select id from l)), '[]'::jsonb),
    'quiz_counts', coalesce((
      select jsonb_object_agg(q.lesson_id::text, q.n)
      from (select lesson_id, count(*) as n from public.lesson_quiz_questions
            where lesson_id in (select id from l) group by lesson_id) q), '{}'::jsonb),
    'exams', coalesce((
      select jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'published', e.published, 'opens_at', e.opens_at, 'duration_minutes', e.duration_minutes, 'description', e.description))
      from public.exams e where e.grade = p_grade and e.published = true), '[]'::jsonb),
    'assignments', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'due_at', a.due_at, 'published', a.published, 'description', a.description))
      from public.assignments a where a.grade = p_grade and a.published = true), '[]'::jsonb),
    'vocab', coalesce((
      select jsonb_agg(jsonb_build_object('unit', v.unit, 'word', v.word, 'meaning', v.meaning, 'position', v.position) order by v.unit, v.position)
      from public.vocab_words v where v.grade = p_grade), '[]'::jsonb)
  );
$function$

