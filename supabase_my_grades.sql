-- Englirise: "ترتيبي" card on the student's scores tab.
-- ADDITIVE ONLY: one new read-only function. No table, column or row is changed.
-- Rank = all-time average percent over the student's exam results, among students of the SAME grade,
-- counting only students with at least one result. Teacher accounts and students who opted out of the
-- board (leaderboard_optout) are not ranked. A student who opted out gets hidden = true and no rank.
-- Rollback: supabase_my_grades_rollback.sql
create or replace function public.my_grade_rank()
returns table (rnk int, of_total int, avg_pct int, exams int, hidden boolean)
language sql stable security definer set search_path = public as $$
  with me as (select id, grade from public.profiles where id = auth.uid()),
  agg as (
    select r.user_id,
           round(100.0 * sum(r.score) / nullif(sum(r.total), 0))::int as pct,
           count(*)::int as n
    from public.exam_results r
    join public.profiles p on p.id = r.user_id
    where p.grade = (select grade from me)
      and (select grade from me) is not null
      and r.total > 0
      and not exists (select 1 from public.leaderboard_optout o where o.student_id = r.user_id)
      and not exists (select 1 from public.admins a where a.user_id = r.user_id)
    group by r.user_id
  ),
  ranked as (
    select user_id, pct, n, (rank() over (order by pct desc))::int as rk, (count(*) over ())::int as tot from agg
  )
  select case when o.student_id is null then rd.rk end,
         coalesce(rd.tot, 0),
         rd.pct,
         coalesce(rd.n, 0),
         (o.student_id is not null)
  from me
  left join ranked rd on rd.user_id = me.id
  left join public.leaderboard_optout o on o.student_id = me.id
  where auth.uid() is not null;
$$;
revoke all on function public.my_grade_rank() from public, anon;
grant execute on function public.my_grade_rank() to authenticated;
