-- Englirise: تحليل لكل مهارة + الدرس اللي يذاكره (per-skill analysis with a lesson recommendation).
-- Additive: one read-only function. No table changes, no data touched.
-- Answers live in exam_attempt_answers (students cannot read that table), so the
-- breakdown is computed here with security definer and only the caller's own rows.

create or replace function public.my_skill_report()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_uid uuid := auth.uid();
  v_skills jsonb;
  v_lessons jsonb;
  v_quiz jsonb;
begin
  if v_uid is null then
    raise exception using errcode = '42501', message = 'login_required';
  end if;

  -- 1) accuracy per skill (grammar / vocab / reading / general)
  with a as (
    select coalesce(q.category, 'general')::text as skill, a.is_correct
      from public.exam_attempt_answers a
      join public.exam_questions q on q.id = a.question_id
     where a.user_id = v_uid
  ), s as (
    select skill,
           count(*) filter (where is_correct)::int as correct,
           count(*)::int as total
      from a group by skill
  )
  select coalesce(jsonb_agg(jsonb_build_object('skill', skill, 'correct', correct, 'total', total)
                            order by total desc, skill), '[]'::jsonb)
    into v_skills from s;

  -- 2) lessons behind the questions the student got wrong
  with w as (
    select l.id as lesson_id, l.title, l.unit,
           count(*)::int as total,
           count(*) filter (where not a.is_correct)::int as wrong
      from public.exam_attempt_answers a
      join public.question_lesson_links ql on ql.question_id = a.question_id
      join public.lessons l on l.id = ql.lesson_id
     where a.user_id = v_uid
     group by l.id, l.title, l.unit
  ), top as (
    select * from w where wrong > 0 order by wrong desc, total desc limit 5
  )
  select coalesce(jsonb_agg(jsonb_build_object('lesson_id', lesson_id, 'title', title, 'unit', unit,
                                               'wrong', wrong, 'total', total)
                            order by wrong desc, total desc), '[]'::jsonb)
    into v_lessons from top;

  -- 3) lesson quizzes he scored low on (works even before any exam has links)
  with q as (
    select l.id as lesson_id, l.title, l.unit, r.score::int as score, r.total::int as total
      from public.lesson_quiz_results r
      join public.lessons l on l.id = r.lesson_id
     where r.user_id = v_uid and r.total > 0 and r.score * 1.0 / r.total < 0.7
     order by r.score * 1.0 / r.total asc, r.total desc
     limit 5
  )
  select coalesce(jsonb_agg(jsonb_build_object('lesson_id', lesson_id, 'title', title, 'unit', unit,
                                               'score', score, 'total', total)), '[]'::jsonb)
    into v_quiz from q;

  return jsonb_build_object('skills', v_skills, 'lessons', v_lessons, 'quiz_lessons', v_quiz);
end;
$function$;

revoke all on function public.my_skill_report() from public, anon;
grant execute on function public.my_skill_report() to authenticated;
