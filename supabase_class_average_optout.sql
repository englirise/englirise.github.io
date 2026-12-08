-- Englirise: "أنت مقابل صفك" — the class average must not count students who hid
-- themselves from the leaderboard (public.leaderboard_optout).
-- Why: a student who opted out of the leaderboard should not have their grades fed
-- into a number shown to classmates. Their own average still shows to them alone.
-- ADDITIVE ONLY: replaces the body of the existing read-only function my_class_average().
-- No table, column, policy or row is changed, and the returned shape is identical,
-- so js/class-average.js keeps working unchanged.
-- class_pct = the mean of each non-opted-out student's own average (each student counts
-- once). Only the caller's grade, only students with at least one graded result,
-- teacher/admin accounts left out.
-- Rollback: supabase_class_average_optout_rollback.sql
create or replace function public.my_class_average()
returns table (my_pct int, my_exams int, class_pct int, class_students int)
language sql stable security definer set search_path = public as $$
  with me as (
    select id, grade from public.profiles where id = auth.uid()
  ),
  per_student as (
    select r.user_id,
           sum(r.score)::numeric as sc,
           sum(r.total)::numeric as tt,
           count(*)::int as n
    from public.exam_results r
    join public.profiles p on p.id = r.user_id
    where (select grade from me) is not null
      and p.grade = (select grade from me)
      and r.total > 0
      and not exists (select 1 from public.admins a where a.user_id = r.user_id)
    group by r.user_id
  ),
  mine as (
    select * from per_student where user_id = (select id from me)
  ),
  class_rows as (
    select * from per_student s
    where not exists (
      select 1 from public.leaderboard_optout o where o.student_id = s.user_id
    )
  )
  select
    (select round(100.0 * sc / nullif(tt, 0))::int from mine),
    (select n from mine),
    (select round(avg(100.0 * sc / nullif(tt, 0)))::int from class_rows),
    (select count(*)::int from class_rows)
  where auth.uid() is not null;
$$;
revoke all on function public.my_class_average() from public, anon;
grant execute on function public.my_class_average() to authenticated;

-- Check after running (as a student): select * from public.my_class_average();
-- must return one row of four numbers and no other student's data.
-- The caller's own my_pct/my_exams still show even if the caller opted out.
