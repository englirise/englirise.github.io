-- Englirise: keep teacher/admin accounts out of the student boards.
-- The admin account has its own test attempts; they should never rank as a student
-- on the weekly top-5 board or the class board. Admin rows are filtered inside the
-- functions, so every student sees the same clean list.
-- How to run: Supabase > SQL Editor > New query > paste this whole file > Run.
-- Safe to run twice: both statements are create or replace. No table or row is changed.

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
      and not exists (select 1 from public.admins a where a.user_id = r.user_id)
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

create or replace function public.class_leaderboard()
returns table (first_name text, activity integer)
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user uuid := auth.uid();
  v_grade text;
begin
  if v_user is null then
    raise exception using errcode = '42501', message = 'auth_required';
  end if;
  select p.grade into v_grade from public.profiles p where p.id = v_user;
  if v_grade is null then
    return;
  end if;
  return query
    select split_part(coalesce(nullif(btrim(p.full_name), ''), 'طالب'), ' ', 1) as first_name,
           (
             (select count(*) from public.lesson_progress lp where lp.user_id = p.id)
             + (select count(*) from public.exam_results er where er.user_id = p.id)
           )::integer as activity
      from public.profiles p
     where p.grade = v_grade
       and p.show_on_class_board = true
       and not exists (select 1 from public.admins a where a.user_id = p.id)
     order by activity desc, first_name
     limit 20;
end;
$function$;

revoke all on function public.class_leaderboard() from public, anon;
grant execute on function public.class_leaderboard() to authenticated;

-- Check after running (as a student): select * from public.weekly_top_students();
-- and select * from public.class_leaderboard(); neither may list the teacher account.

-- Applied 2026-12-05 on project muylazfwejossqxfxgis.
-- monthly_board() and weekly_challenge_board() already excluded admins; only the two
-- functions above were missing it.
-- Separate data step applied the same day (not repeated here): the teacher's own test
-- student account was opted out of the weekly board, which is the row that was showing
-- up as a 100% student:
--   insert into public.leaderboard_optout (student_id)
--   values ('14f18e73-5898-4de4-ba18-f5fa3e8140e1') on conflict do nothing;
