-- Englirise: teachers and the owner are never behind the prerequisite gate.
-- Companion rollback: supabase_lesson_prereq_teacher_bypass_rollback.sql
--
-- my_lesson_state() is per user, so an admin account was judged like a student: with
-- requires_quiz_pass = true the teacher's own course page showed every lesson after the
-- first as locked. This migration adds one early return: a caller listed in public.admins
-- gets 'open' for every lesson. Nothing else changes: a normal student still needs the
-- previous lesson's quiz at 50% or a teacher unlock.

-- Englirise: judge the prerequisite gate from the lesson quiz the student actually takes.
-- Companion rollback: supabase_lesson_prereq_quiz_pass_rollback.sql
--
-- Before this migration my_lesson_state() called a lesson "passed" only when an exam result
-- existed for a question linked to the previous lesson through public.question_lesson_links.
-- That table has never had a row, so with requires_quiz_pass = true no student could open a
-- gated lesson. This migration keeps the same shape, the same security definer and the same
-- pass mark (public.lesson_pass_percent(), 50%), and reads the previous lesson's own quiz
-- instead: public.lesson_quiz_results holds one row per (user, lesson) and keeps the best
-- score, so a retry that passes counts.
--
-- Nothing else changes: no gate on a lesson whose requires_quiz_pass is false, the teacher
-- override in public.lesson_unlocks still opens one lesson for one student, and the first
-- lesson of a course is never gated.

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

  -- Teachers and the owner are never gated: the panel is how they check a student's lessons,
  -- and a lock on their own course page reads as a broken course.
  if exists (select 1 from public.admins a where a.user_id = v_uid) then
    return 'open';
  end if;

  select l.requires_quiz_pass, l.course_id, l.position
    into v_req, v_course, v_pos
    from public.lessons l
   where l.id = p_lesson;
  if v_req is null then
    return 'locked'; -- unknown lesson
  end if;
  if v_req is false then
    return 'open'; -- no gate on this lesson
  end if;

  if exists (
    select 1 from public.lesson_unlocks u
     where u.lesson_id = p_lesson and u.user_id = v_uid
  ) then
    return 'open'; -- the teacher opened it for him
  end if;

  select l.id into v_prev
    from public.lessons l
   where l.course_id = v_course and l.position < v_pos
   order by l.position desc
   limit 1;
  if v_prev is null then
    return 'open'; -- first lesson in the course is never gated
  end if;

  -- Passed if the student's best result on the previous lesson's own quiz reaches the pass
  -- mark. lesson_quiz_results keeps the greatest score per (user, lesson), so a retry that
  -- passes counts.
  select exists (
    select 1
      from public.lesson_quiz_results r
     where r.lesson_id = v_prev
       and r.user_id = v_uid
       and r.total > 0
       and (r.score * 100.0 / r.total) >= public.lesson_pass_percent()
  ) into v_ok;

  return case when v_ok then 'open' else 'locked' end;
end;
$function$;
