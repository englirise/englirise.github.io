-- Course cohorts are separate from one-off live sessions.
-- Students can book only groups for a course they can access.

create table if not exists public.course_groups (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  group_name text not null check (char_length(btrim(group_name)) between 1 and 100),
  schedule_text text not null check (char_length(btrim(schedule_text)) between 1 and 240),
  capacity integer not null check (capacity between 1 and 5000),
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists course_groups_course_idx on public.course_groups(course_id, published);

create table if not exists public.course_group_bookings (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.course_groups(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (group_id, user_id)
);
create index if not exists course_group_bookings_group_idx on public.course_group_bookings(group_id);

alter table public.course_groups enable row level security;
alter table public.course_group_bookings enable row level security;
revoke all on public.course_groups, public.course_group_bookings from anon;
grant select, insert, update, delete on public.course_groups to authenticated;
grant select, insert, update, delete on public.course_group_bookings to authenticated;

drop policy if exists "Admins manage course groups" on public.course_groups;
create policy "Admins manage course groups" on public.course_groups
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Students read eligible course groups" on public.course_groups;
create policy "Students read eligible course groups" on public.course_groups
  for select to authenticated using (
    exists (
      select 1 from public.courses c
      where c.id = course_id and c.published
        and (
          (c.requires_code = false and c.grade = (select p.grade from public.profiles p where p.id = auth.uid()))
          or exists (
            select 1 from public.course_access a
            where a.user_id = auth.uid() and a.course_id = c.id
        )
      )
    )
    and (
      published
      or exists (
        select 1 from public.course_group_bookings b
        where b.group_id = course_groups.id and b.user_id = auth.uid()
      )
    )
  );

drop policy if exists "Admins manage course group bookings" on public.course_group_bookings;
create policy "Admins manage course group bookings" on public.course_group_bookings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Students read own course group bookings" on public.course_group_bookings;
create policy "Students read own course group bookings" on public.course_group_bookings
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "Students cancel own course group bookings" on public.course_group_bookings;
create policy "Students cancel own course group bookings" on public.course_group_bookings
  for delete to authenticated using (user_id = auth.uid() or public.is_admin());

-- Lock the group row around count + insert so concurrent requests cannot
-- oversubscribe the final seat. Booking remains free/manual; this is not a
-- payment or purchase confirmation.
create or replace function public.book_course_group(p_group_id uuid)
returns text
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_course_id uuid;
  v_capacity integer;
  v_group_published boolean;
  v_course public.courses%rowtype;
  v_user_id uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'auth_required';
  end if;

  select g.course_id, g.capacity, g.published
    into v_course_id, v_capacity, v_group_published
    from public.course_groups g
   where g.id = p_group_id
   for update;
  if not found or not v_group_published then
    raise exception using errcode = 'P0001', message = 'group_not_available';
  end if;

  select c.* into v_course
    from public.courses c
   where c.id = v_course_id and c.published;
  if not found then
    raise exception using errcode = 'P0001', message = 'course_not_available';
  end if;

  if not (
    (v_course.requires_code = false and v_course.grade = (select p.grade from public.profiles p where p.id = v_user_id))
    or exists (
      select 1 from public.course_access a
      where a.user_id = v_user_id and a.course_id = v_course_id
    )
  ) then
    raise exception using errcode = '42501', message = 'course_not_entitled';
  end if;

  if exists (
    select 1 from public.course_group_bookings b
    where b.group_id = p_group_id and b.user_id = v_user_id
  ) then
    return 'already_booked';
  end if;

  if (select count(*) from public.course_group_bookings b where b.group_id = p_group_id) >= v_capacity then
    raise exception using errcode = 'P0001', message = 'group_full';
  end if;

  insert into public.course_group_bookings(group_id, user_id)
  values (p_group_id, v_user_id)
  on conflict (group_id, user_id) do nothing;
  if not found then return 'already_booked'; end if;
  return 'booked';
end;
$function$;
revoke all on function public.book_course_group(uuid) from public, anon;
grant execute on function public.book_course_group(uuid) to authenticated;

create or replace function public.course_group_seats(p_group_id uuid)
returns integer
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_count integer;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'auth_required';
  end if;
  if not public.is_admin() and not exists (
    select 1
    from public.course_groups g
    join public.courses c on c.id = g.course_id
    where g.id = p_group_id and g.published and c.published
      and (
        (c.requires_code = false and c.grade = (select p.grade from public.profiles p where p.id = auth.uid()))
        or exists (
          select 1 from public.course_access a
          where a.user_id = auth.uid() and a.course_id = c.id
        )
      )
  ) then
    return null;
  end if;
  select count(*)::integer into v_count
    from public.course_group_bookings b where b.group_id = p_group_id;
  return v_count;
end;
$function$;
revoke all on function public.course_group_seats(uuid) from public, anon;
grant execute on function public.course_group_seats(uuid) to authenticated;
