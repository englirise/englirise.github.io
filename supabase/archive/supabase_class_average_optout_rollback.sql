-- Rollback for supabase_class_average_optout.sql: puts back the previous body of
-- my_class_average(), where the class average counted every student in the grade
-- including those who hid themselves from the leaderboard.
-- No table or row is touched, so nothing else has to be undone.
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
  )
  select
    (select round(100.0 * sc / nullif(tt, 0))::int from mine),
    (select n from mine),
    (select round(avg(100.0 * sc / nullif(tt, 0)))::int from per_student),
    (select count(*)::int from per_student)
  where auth.uid() is not null;
$$;
revoke all on function public.my_class_average() from public, anon;
grant execute on function public.my_class_average() to authenticated;
