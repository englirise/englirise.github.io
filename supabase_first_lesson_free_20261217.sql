-- أول درس مجاني في كل كورس (2026-12-17)
-- public_curriculum بترجّع كمان 'first': أول درس منشور عنده فيديو في كورس الصف،
-- عشان الزائر يشوفه من غير حساب. مفيش أي ids أو جداول جديدة — نفس الوظيفة.
-- Rollback: supabase_first_lesson_free_20261217_rollback.sql
create or replace function public.public_curriculum(p_grade text)
returns jsonb
language sql
stable security definer
set search_path to 'public', 'pg_temp'
as $function$
  with c as (
    select id from public.courses
    where grade = p_grade and published = true
    limit 1
  ), l as (
    select left(le.title, 200) as title, le.unit, le.position, le.id,
           nullif(btrim(le.youtube_url), '') as video
    from public.lessons le
    join c on c.id = le.course_id
    where le.published = true
      and (le.publish_at is null or le.publish_at <= now())
  ), f as (
    select title, unit, video from l
    where video is not null
    order by unit nulls last, position nulls last, title
    limit 1
  )
  select jsonb_build_object(
    'grade', p_grade,
    'units', coalesce((
      select jsonb_agg(jsonb_build_object('u', s.u, 'lessons', s.titles) order by s.u)
      from (select unit as u, jsonb_agg(title order by position, title) as titles
            from l where unit is not null group by unit) s), '[]'::jsonb),
    'lessons', (select count(*) from l),
    'questions', (select count(*) from public.lesson_quiz_questions q join l on l.id = q.lesson_id),
    'files', (select count(*) from public.lesson_files f2 join l on l.id = f2.lesson_id),
    'first', (select jsonb_build_object('unit', unit, 'title', title, 'video', video) from f)
  );
$function$;
