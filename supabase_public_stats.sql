-- Englirise: numbers for the public stats page.
-- ADDITIVE ONLY: one new read-only function. No table, column, row or policy is changed.
-- It returns aggregates only: counts and one average. No student name, id, phone or
-- per-student row can come out of it, and it takes no arguments, so it cannot be pointed
-- at a particular student.
-- It is granted to anon on purpose, because the page that shows it has no login.
-- Rollback: supabase_public_stats_rollback.sql
create or replace function public.public_stats()
returns jsonb language sql stable security definer set search_path = public as $$
  with students as (
    select p.id from public.profiles p
    where not exists (select 1 from public.admins a where a.user_id = p.id)
  )
  select jsonb_build_object(
    'students',     (select count(*) from students),
    'courses',      (select count(*) from public.courses where published),
    'lessons',      (select count(*) from public.lessons where published),
    'lessons_done', (select count(*) from public.lesson_progress),
    'exams_taken',  (select count(*) from public.exam_results),
    'avg_pct',      (select round(avg(100.0 * score / nullif(total, 0)))::int
                     from public.exam_results where total > 0),
    'study_hours',  (select round(sum(minutes) / 60.0)::int from public.study_sessions)
  );
$$;
revoke all on function public.public_stats() from public;
grant execute on function public.public_stats() to anon, authenticated;

-- Check after running, signed out: select public.public_stats();
-- must return one row of numbers and nothing about any student.
