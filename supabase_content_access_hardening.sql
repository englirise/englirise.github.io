-- Englirise content access hardening
-- Safe to apply before the matching frontend rollout. The column-level
-- restriction on live_sessions.meeting_url is staged separately and must be
-- applied only after the frontend calls these RPCs.

-- Keep lesson access aligned with course entitlement. There must be no broad
-- public/authenticated SELECT policy that ORs around the course-code checks.
alter table public.lessons enable row level security;
drop policy if exists "Public read published lessons" on public.lessons;
drop policy if exists "Students read own grade lessons" on public.lessons;
create policy "Students read own grade lessons" on public.lessons
  for select to authenticated
  using (published and exists (
    select 1 from public.courses c
    where c.id = lessons.course_id
      and c.published
      and c.requires_code = false
      and c.grade = (select p.grade from public.profiles p where p.id = auth.uid())
  ));
drop policy if exists "Students read activated course lessons" on public.lessons;
create policy "Students read activated course lessons" on public.lessons
  for select to authenticated
  using (published and exists (
    select 1 from public.course_access a
    join public.courses c on c.id = a.course_id
    where a.user_id = auth.uid()
      and a.course_id = lessons.course_id
      and c.published
  ));

-- Remove both legacy file policies: one omitted code/grade checks and the
-- other allowed same-grade students to read files from code-locked courses.
alter table public.lesson_files enable row level security;
revoke all on public.lesson_files from anon;
grant select, insert, update, delete on public.lesson_files to authenticated;
drop policy if exists "Students read files of published lessons" on public.lesson_files;
drop policy if exists "Students read own grade lesson files" on public.lesson_files;
drop policy if exists "Students read accessible lesson files" on public.lesson_files;
create policy "Students read accessible lesson files"
  on public.lesson_files for select to authenticated
  using (exists (
    select 1
    from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = lesson_files.lesson_id
      and l.published
      and c.published
      and (
        (c.requires_code = false and c.grade = (select p.grade from public.profiles p where p.id = auth.uid()))
        or exists (
          select 1 from public.course_access a
          where a.user_id = auth.uid() and a.course_id = c.id
        )
      )
  ));

-- A student can retrieve a meeting URL only when they hold a valid booking
-- for that published session and still match its grade. Administrators can
-- retrieve any URL for management/backup purposes.
create or replace function public.live_session_meeting_url(p_session_id uuid)
returns text
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_url text;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'auth_required';
  end if;

  if public.is_admin() then
    select s.meeting_url into v_url
    from public.live_sessions s
    where s.id = p_session_id;
    return v_url;
  end if;

  select s.meeting_url into v_url
  from public.live_sessions s
  join public.live_bookings b on b.session_id = s.id
  where s.id = p_session_id
    and b.user_id = auth.uid()
    and s.published
    and s.grade = (select p.grade from public.profiles p where p.id = auth.uid());
  return v_url;
end;
$function$;
revoke all on function public.live_session_meeting_url(uuid) from public, anon;
grant execute on function public.live_session_meeting_url(uuid) to authenticated;

-- Preserve full meeting URLs in administrator-only JSON backups without
-- granting authenticated users direct SELECT on the protected column.
create or replace function public.admin_export_live_sessions()
returns setof public.live_sessions
language sql
security definer
set search_path = pg_catalog
as $function$
  select s
  from public.live_sessions s
  where public.is_admin()
  order by s.starts_at desc
  limit 10000
$function$;
revoke all on function public.admin_export_live_sessions() from public, anon;
grant execute on function public.admin_export_live_sessions() to authenticated;
