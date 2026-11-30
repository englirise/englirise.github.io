-- Englirise: weekly top-5 board for students (first name + percentage only, same grade only).
-- NOT RUN YET. How to run: Supabase > SQL Editor > New query > paste this whole file > Run.
-- Safe to run twice. Adds one small table and two functions. No existing table or row is changed.
-- Students still cannot read other students' rows in exam_results or profiles. The board comes
-- only through the function below, which returns at most 5 rows of (rank, first name, percent, exam count).

create table if not exists public.leaderboard_optout (
  student_id uuid primary key references public.profiles(id) on delete cascade
);
alter table public.leaderboard_optout enable row level security;
drop policy if exists "Students manage own leaderboard opt-out" on public.leaderboard_optout;
create policy "Students manage own leaderboard opt-out"
on public.leaderboard_optout for all to authenticated
using (student_id = auth.uid() or public.is_admin())
with check (student_id = auth.uid() or public.is_admin());
revoke all on public.leaderboard_optout from anon;

create or replace function public.weekly_top_students()
returns table (rnk int, first_name text, pct int, exams int)
language sql stable security definer set search_path = public as $$
  with me as (select grade from public.profiles where id = auth.uid()),
  agg as (
    select r.user_id,
           round(100.0 * sum(r.score) / nullif(sum(r.total), 0))::int as pct,
           count(*)::int as exams
    from public.exam_results r
    join public.profiles p on p.id = r.user_id
    where p.grade = (select grade from me)
      and (select grade from me) is not null
      and r.created_at >= now() - interval '7 days'
      and r.total > 0
      and not exists (select 1 from public.leaderboard_optout o where o.student_id = r.user_id)
    group by r.user_id
  )
  select (row_number() over (order by a.pct desc, a.exams desc, a.user_id))::int,
         coalesce(nullif(split_part(btrim(p.full_name), ' ', 1), ''), 'طالب'),
         a.pct, a.exams
  from agg a join public.profiles p on p.id = a.user_id
  order by a.pct desc, a.exams desc, a.user_id
  limit 5;
$$;
revoke all on function public.weekly_top_students() from public, anon;
grant execute on function public.weekly_top_students() to authenticated;

-- Check after running (as a student): select * from public.weekly_top_students();
-- must return at most 5 rows, only first names, only students of the caller's own grade.
-- As a student: select * from public.exam_results; must still return only that student's own rows.
