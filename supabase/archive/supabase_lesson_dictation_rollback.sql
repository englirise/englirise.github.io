-- Englirise: rollback for the lesson dictation gate.
-- Drops the dictation results table and puts the points formula back exactly as
-- it was before supabase_lesson_dictation.sql. Safe to run once.

drop policy if exists "Students read own dictation results" on public.lesson_dictation_results;
drop policy if exists "Students write own dictation results" on public.lesson_dictation_results;
drop table if exists public.lesson_dictation_results;

-- Original student_points (before the dictation bonus).
create or replace function public.student_points(p_uid uuid)
returns int language sql stable security definer set search_path = public as $$
  select coalesce((
    select count(*) * 10 from public.lesson_progress where user_id = p_uid
  ), 0)
  + coalesce((
    select count(*) * 20 + coalesce(sum(case when total > 0 then round(score * 30.0 / total) else 0 end), 0)
    from public.exam_results where user_id = p_uid
  ), 0)
  + coalesce((
    select sum(floor(minutes / 5.0)) from public.study_sessions where user_id = p_uid
  ), 0)::int;
$$;
revoke all on function public.student_points(uuid) from public, anon;
