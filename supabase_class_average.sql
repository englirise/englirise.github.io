-- Englirise: "أنت مقابل صفك" — the student's own average next to the average of their class.
-- ADDITIVE ONLY: one new read-only function. No table, column, policy or row is changed.
-- Privacy: the function returns four numbers about the caller and the class as a whole.
-- It never returns another student's row, name or id, so exam_results stays locked down.
-- class_pct = the mean of each student's own average (each student counts once, whatever
-- how many exams they took). Only the caller's grade, only students with at least one
-- graded result, teacher/admin accounts left out.
-- Rollback: supabase_class_average_rollback.sql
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

-- Check after running (as a student): select * from public.my_class_average();
-- must return one row of four numbers and no other student's data.
-- As a student: select * from public.exam_results; must still return only that student's own rows.
