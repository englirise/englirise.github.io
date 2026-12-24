-- Englirise: numbers for the public stats page.
-- ADDITIVE ONLY: one read-only function. No table, column, row or policy is changed.
-- Returns aggregates only: counts and one average. No name, id, phone or per-student row
-- can come out of it, and it takes no arguments, so it cannot be pointed at a student.
--
-- PRIVACY RULE (v2, 2026-12-08): achievement numbers are withheld until at least
-- MIN_STUDENTS different students contribute to that number. With a small cohort a
-- single exam score or lesson completion is a specific student's result, and showing a
-- count or an average would hand it to anyone holding the public anon key. Each metric is
-- gated on its own contributor count, so subtracting one published number from another
-- cannot expose an individual either.
--
-- It is granted to anon on purpose, because the page that shows it has no login.
-- Rollback: supabase_public_stats_rollback.sql
create or replace function public.public_stats()
returns jsonb language sql stable security definer set search_path = public as $$
  with s as (
    select p.id from public.profiles p
    where not exists (select 1 from public.admins a where a.user_id = p.id)
  ),
  lp as (
    select count(*)::int as total, count(distinct x.user_id)::int as who
    from public.lesson_progress x join s on s.id = x.user_id
  ),
  ex as (
    select count(*)::int as total,
           count(distinct x.user_id)::int as who,
           round(avg(100.0 * x.score / nullif(x.total, 0)))::int as avg_pct
    from public.exam_results x join s on s.id = x.user_id
    where x.total > 0
  ),
  ss as (
    select round(sum(x.minutes) / 60.0)::int as hours, count(distinct x.user_id)::int as who
    from public.study_sessions x join s on s.id = x.user_id
  )
  select jsonb_build_object(
    'students', (select count(*) from s),
    'courses',  (select count(*) from public.courses where published),
    'min_students', 5,
    'lessons_done', case when (select who from lp) >= 5 then (select total from lp) end,
    'exams_taken',  case when (select who from ex) >= 5 then (select total from ex) end,
    'avg_pct',      case when (select who from ex) >= 5 then (select avg_pct from ex) end,
    'study_hours',  case when (select who from ss) >= 5 then (select hours from ss) end
  );
$$;
revoke all on function public.public_stats() from public;
grant execute on function public.public_stats() to anon, authenticated;

-- Check after running, signed out: select public.public_stats();
-- With fewer than 5 contributing students every achievement number must come back null,
-- and only students and courses counts are visible.
