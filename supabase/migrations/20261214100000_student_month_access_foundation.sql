-- Monthly subscription foundation for Englirise.
-- Additive only: does not alter existing student records, grades, lessons or course access.
create table if not exists public.student_month_access (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  month_no smallint not null check (month_no between 1 and 3),
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  granted_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_month_access_dates_check check (expires_at > starts_at),
  constraint student_month_access_unique unique (user_id, course_id, month_no)
);

create index if not exists student_month_access_active_idx
  on public.student_month_access (user_id, course_id, expires_at);

alter table public.student_month_access enable row level security;

drop policy if exists "Students read own monthly access" on public.student_month_access;
create policy "Students read own monthly access"
  on public.student_month_access for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

revoke all on public.student_month_access from anon, authenticated;
grant select on public.student_month_access to authenticated;

create or replace function public.my_month_access(p_course_id uuid)
returns table(month_no smallint, starts_at timestamptz, expires_at timestamptz, is_active boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select a.month_no, a.starts_at, a.expires_at, (a.starts_at <= now() and a.expires_at > now()) as is_active
  from public.student_month_access a
  where a.user_id = auth.uid()
    and a.course_id = p_course_id
  order by a.month_no;
$$;

create or replace function public.admin_month_access(p_user_id uuid, p_course_id uuid)
returns table(month_no smallint, starts_at timestamptz, expires_at timestamptz, is_active boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'admin_only';
  end if;
  return query
    select a.month_no, a.starts_at, a.expires_at, (a.starts_at <= now() and a.expires_at > now()) as is_active
    from public.student_month_access a
    where a.user_id = p_user_id and a.course_id = p_course_id
    order by a.month_no;
end;
$$;

create or replace function public.admin_grant_month_access(
  p_user_id uuid,
  p_course_id uuid,
  p_month_no smallint,
  p_days integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_grade text;
  v_units integer;
  v_expires timestamptz;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'admin_only';
  end if;
  if p_user_id is null or p_course_id is null or p_month_no not between 1 and 3 then
    raise exception using errcode = '22023', message = 'invalid_month_access_request';
  end if;
  if p_days is null or p_days < 1 or p_days > 365 then
    raise exception using errcode = '22023', message = 'days_must_be_between_1_and_365';
  end if;

  select c.grade into v_grade
  from public.courses c
  where c.id = p_course_id and c.published = true;

  if v_grade is null then
    raise exception using errcode = '22023', message = 'published_course_not_found';
  end if;
  if v_grade <> 'grade12' then
    raise exception using errcode = '22023', message = 'monthly_access_not_configured_for_grade';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id and p.grade = v_grade) then
    raise exception using errcode = '22023', message = 'student_grade_mismatch';
  end if;

  select count(*)::integer into v_units
  from public.lessons l
  where l.course_id = p_course_id
    and l.published = true
    and l.unit between ((p_month_no - 1) * 2 + 1) and (p_month_no * 2);

  if v_units = 0 then
    raise exception using errcode = '22023', message = 'month_has_no_published_lessons';
  end if;

  v_expires := now() + make_interval(days => p_days);
  insert into public.student_month_access
    (user_id, course_id, month_no, starts_at, expires_at, granted_by, updated_at)
  values
    (p_user_id, p_course_id, p_month_no, now(), v_expires, auth.uid(), now())
  on conflict (user_id, course_id, month_no)
  do update set
    starts_at = now(),
    expires_at = excluded.expires_at,
    granted_by = auth.uid(),
    updated_at = now()
  returning expires_at into v_expires;

  return jsonb_build_object('ok', true, 'month_no', p_month_no, 'expires_at', v_expires);
end;
$$;

create or replace function public.admin_revoke_month_access(
  p_user_id uuid,
  p_course_id uuid,
  p_month_no smallint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'admin_only';
  end if;
  if p_user_id is null or p_course_id is null or p_month_no not between 1 and 3 then
    raise exception using errcode = '22023', message = 'invalid_month_access_request';
  end if;

  delete from public.student_month_access
  where user_id = p_user_id and course_id = p_course_id and month_no = p_month_no;
  get diagnostics v_count = row_count;
  return jsonb_build_object('ok', true, 'revoked', v_count > 0);
end;
$$;

revoke all on function public.my_month_access(uuid) from public, anon;
revoke all on function public.admin_month_access(uuid, uuid) from public, anon;
revoke all on function public.admin_grant_month_access(uuid, uuid, smallint, integer) from public, anon;
revoke all on function public.admin_revoke_month_access(uuid, uuid, smallint) from public, anon;
grant execute on function public.my_month_access(uuid) to authenticated;
grant execute on function public.admin_month_access(uuid, uuid) to authenticated;
grant execute on function public.admin_grant_month_access(uuid, uuid, smallint, integer) to authenticated;
grant execute on function public.admin_revoke_month_access(uuid, uuid, smallint) to authenticated;
