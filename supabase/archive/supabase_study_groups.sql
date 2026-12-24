-- Englirise: مجموعات دراسة — طلاب نفس الصف يتنافسوا في مجموعات صغيرة.
-- Two tables + four functions. Additive: nothing existing is touched.
-- Same privacy line as the study room: first names only, one group per student,
-- and a student can only see his own group's members and the grade standings.

create table if not exists public.study_groups (
  id uuid primary key default gen_random_uuid(),
  grade text not null check (grade in ('grade10', 'grade11', 'grade12')),
  name text not null check (char_length(btrim(name)) between 2 and 40),
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  max_members smallint not null default 8 check (max_members between 2 and 20),
  created_at timestamptz not null default now()
);

create table if not exists public.study_group_members (
  group_id uuid not null references public.study_groups(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id),
  unique (user_id)
);

alter table public.study_groups enable row level security;
alter table public.study_group_members enable row level security;
revoke all on public.study_groups from anon;
revoke all on public.study_group_members from anon;
grant select on public.study_groups to authenticated;
grant select on public.study_group_members to authenticated;

-- Direct reads are closed on purpose: a group row carries the invite code and the
-- owner id, so no student may read the table itself. Everything the card shows
-- comes from my_study_group(), which is caller-scoped.
drop policy if exists "Read own grade groups" on public.study_groups;
drop policy if exists "Admin reads groups" on public.study_groups;
create policy "Admin reads groups" on public.study_groups for select to authenticated
  using (public.is_admin());

-- The caller's own group id, read with definer rights so this policy does not
-- select from the table it protects (that would raise "infinite recursion").
create or replace function public.my_group_id()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select m.group_id from public.study_group_members m where m.user_id = auth.uid() limit 1;
$function$;
revoke all on function public.my_group_id() from public, anon;
grant execute on function public.my_group_id() to authenticated;

drop policy if exists "Read own group members" on public.study_group_members;
drop policy if exists "Read own membership" on public.study_group_members;
create policy "Read own membership" on public.study_group_members for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Helper: activity points = finished lessons + submitted exams (same idea as class_leaderboard).
create or replace function public.study_group_points(p_user uuid)
returns integer
language sql
security definer
set search_path = pg_catalog
as $function$
  select ((select count(*) from public.lesson_progress lp where lp.user_id = p_user)
        + (select count(*) from public.exam_results er where er.user_id = p_user))::integer;
$function$;
revoke all on function public.study_group_points(uuid) from public, anon;

create or replace function public.create_study_group(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_uid uuid := auth.uid();
  v_grade text;
  v_code text;
  v_try integer := 0;
begin
  if v_uid is null then raise exception using errcode = '42501', message = 'login_required'; end if;
  select p.grade::text into v_grade from public.profiles p where p.id = v_uid;
  if v_grade is null then raise exception using errcode = 'P0001', message = 'no_grade'; end if;
  if p_name is null or char_length(btrim(p_name)) < 2 then
    raise exception using errcode = '22023', message = 'name_too_short';
  end if;
  if exists (select 1 from public.study_group_members m where m.user_id = v_uid) then
    raise exception using errcode = 'P0001', message = 'already_in_group';
  end if;
  loop
    v_try := v_try + 1;
    -- no pgcrypto dependency: a uuid is core, and its hex is A-Z0-9 already.
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    begin
      insert into public.study_groups (grade, name, code, owner_id)
      values (v_grade, btrim(p_name), v_code, v_uid);
      exit;
    exception when unique_violation then
      if v_try >= 6 then raise exception using errcode = 'P0001', message = 'code_clash'; end if;
    end;
  end loop;
  insert into public.study_group_members (group_id, user_id)
  select g.id, v_uid from public.study_groups g where g.code = v_code;
  return jsonb_build_object('ok', true, 'code', v_code);
end;
$function$;
revoke all on function public.create_study_group(text) from public, anon;
grant execute on function public.create_study_group(text) to authenticated;

create or replace function public.join_study_group(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_uid uuid := auth.uid();
  v_grade text;
  v_group public.study_groups%rowtype;
  v_count integer;
begin
  if v_uid is null then raise exception using errcode = '42501', message = 'login_required'; end if;
  select p.grade::text into v_grade from public.profiles p where p.id = v_uid;
  select * into v_group from public.study_groups g where g.code = upper(btrim(coalesce(p_code, '')));
  if not found then raise exception using errcode = 'P0001', message = 'no_such_group'; end if;
  if v_group.grade is distinct from v_grade then raise exception using errcode = 'P0001', message = 'other_grade'; end if;
  if exists (select 1 from public.study_group_members m where m.user_id = v_uid) then
    raise exception using errcode = 'P0001', message = 'already_in_group';
  end if;
  select count(*) into v_count from public.study_group_members m where m.group_id = v_group.id;
  if v_count >= v_group.max_members then raise exception using errcode = 'P0001', message = 'group_full'; end if;
  insert into public.study_group_members (group_id, user_id) values (v_group.id, v_uid);
  return jsonb_build_object('ok', true, 'name', v_group.name);
end;
$function$;
revoke all on function public.join_study_group(text) from public, anon;
grant execute on function public.join_study_group(text) to authenticated;

create or replace function public.leave_study_group()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare v_uid uuid := auth.uid(); v_left integer;
begin
  if v_uid is null then raise exception using errcode = '42501', message = 'login_required'; end if;
  delete from public.study_group_members m where m.user_id = v_uid;
  get diagnostics v_left = row_count;
  delete from public.study_groups g where g.owner_id = v_uid
    and not exists (select 1 from public.study_group_members m where m.group_id = g.id);
  return jsonb_build_object('ok', v_left > 0);
end;
$function$;
revoke all on function public.leave_study_group() from public, anon;
grant execute on function public.leave_study_group() to authenticated;

-- What the card shows: my group, its members with points, and the grade standings.
create or replace function public.my_study_group()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_uid uuid := auth.uid();
  v_grade text;
  v_group public.study_groups%rowtype;
  v_members jsonb;
  v_standings jsonb;
begin
  if v_uid is null then raise exception using errcode = '42501', message = 'login_required'; end if;
  select p.grade::text into v_grade from public.profiles p where p.id = v_uid;
  select g.* into v_group
    from public.study_groups g
    join public.study_group_members m on m.group_id = g.id
   where m.user_id = v_uid;
  if not found then
    return jsonb_build_object('group', null);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'name', split_part(coalesce(nullif(btrim(p.full_name), ''), 'طالب'), ' ', 1),
           'points', public.study_group_points(p.id),
           'me', p.id = v_uid) order by public.study_group_points(p.id) desc), '[]'::jsonb)
    into v_members
    from public.study_group_members m
    join public.profiles p on p.id = m.user_id
   where m.group_id = v_group.id;

  select coalesce(jsonb_agg(jsonb_build_object('name', name, 'total', total, 'mine', mine) order by total desc), '[]'::jsonb)
    into v_standings
    from (
      select g.name,
             sum(public.study_group_points(m.user_id))::int as total,
             bool_or(m.user_id = v_uid) as mine
        from public.study_groups g
        join public.study_group_members m on m.group_id = g.id
       where g.grade = v_grade
       group by g.id, g.name
       order by total desc
       limit 10
    ) s;

  return jsonb_build_object(
    'group', jsonb_build_object('id', v_group.id, 'name', v_group.name, 'code', v_group.code,
                                'max_members', v_group.max_members, 'owner', v_group.owner_id = v_uid),
    'members', v_members, 'standings', v_standings);
end;
$function$;
revoke all on function public.my_study_group() from public, anon;
grant execute on function public.my_study_group() to authenticated;
