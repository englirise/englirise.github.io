-- Rollback for supabase_lesson_prereq_quiz_pass.sql
-- Puts my_lesson_state() back to the version that judged "passed" from exam_results joined
-- through question_lesson_links. With requires_quiz_pass = true that version leaves every
-- gated lesson locked for every student, because question_lesson_links is empty.

create or replace function public.my_lesson_state(p_lesson uuid)
returns text
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_req boolean;
  v_course uuid;
  v_pos integer;
  v_prev uuid;
  v_ok boolean;
begin
  if v_uid is null then
    return 'locked';
  end if;

  select l.requires_quiz_pass, l.course_id, l.position
    into v_req, v_course, v_pos
    from public.lessons l
   where l.id = p_lesson;
  if v_req is null then
    return 'locked';
  end if;
  if v_req is false then
    return 'open';
  end if;

  if exists (
    select 1 from public.lesson_unlocks u
     where u.lesson_id = p_lesson and u.user_id = v_uid
  ) then
    return 'open';
  end if;

  select l.id into v_prev
    from public.lessons l
   where l.course_id = v_course and l.position < v_pos
   order by l.position desc
   limit 1;
  if v_prev is null then
    return 'open';
  end if;

  select exists (
    select 1
      from public.exam_results er
      join public.exam_questions q on q.exam_id = er.exam_id
      join public.question_lesson_links ql on ql.question_id = q.id
     where ql.lesson_id = v_prev
       and er.user_id = v_uid
       and er.total > 0
       and (er.score * 100.0 / er.total) >= public.lesson_pass_percent()
  ) into v_ok;

  return case when v_ok then 'open' else 'locked' end;
end;
$function$;
