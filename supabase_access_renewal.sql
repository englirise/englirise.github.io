-- Englirise: renew a student's course access in one tap.
-- ADDITIVE and safe to run on a live database:
--  * One new log table (access_renewals). Nothing existing is altered.
--  * One new function renew_course_access(student, course). Admin only.
--    It moves course_access.granted_at to now(), so the period becomes
--    "today + courses.access_days" for that one student and that one course.
--    Because the remaining time can never be more than access_days, moving
--    granted_at to today never shortens an active period; it only adds.
--  * It refuses courses without access_days and students with no access row,
--    so it cannot invent access that the code flow did not grant.
--  * The code-redeem flow (redeem_course_code) and every policy stay untouched.
-- Rollback: supabase_access_renewal_rollback.sql

create table if not exists public.access_renewals (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  renewed_by uuid references auth.users(id) on delete set null,
  renewed_at timestamptz not null default now(),
  days integer not null,
  previous_granted_at timestamptz,
  new_granted_at timestamptz not null
);

create index if not exists access_renewals_user_idx on public.access_renewals (user_id, renewed_at desc);

alter table public.access_renewals enable row level security;

drop policy if exists "Admin reads access renewals" on public.access_renewals;
create policy "Admin reads access renewals" on public.access_renewals
  for select to authenticated using (public.is_admin());

grant select on public.access_renewals to authenticated;

create or replace function public.renew_course_access(p_user_id uuid, p_course_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_days integer;
  v_old timestamptz;
  v_new timestamptz;
begin
  if not public.is_admin() then
    raise exception 'not allowed';
  end if;

  select access_days into v_days from public.courses where id = p_course_id;
  if v_days is null then
    raise exception 'course has no access period';
  end if;

  select granted_at into v_old
    from public.course_access
    where user_id = p_user_id and course_id = p_course_id;
  if v_old is null then
    raise exception 'student has no access to this course';
  end if;

  v_new := now();

  update public.course_access
    set granted_at = v_new
    where user_id = p_user_id and course_id = p_course_id;

  insert into public.access_renewals (user_id, course_id, renewed_by, days, previous_granted_at, new_granted_at)
    values (p_user_id, p_course_id, auth.uid(), v_days, v_old, v_new);

  return jsonb_build_object(
    'ok', true,
    'days', v_days,
    'granted_at', v_new,
    'previous_granted_at', v_old,
    'expires_at', v_new + make_interval(days => v_days)
  );
end $$;

revoke all on function public.renew_course_access(uuid, uuid) from public, anon;
grant execute on function public.renew_course_access(uuid, uuid) to authenticated;
