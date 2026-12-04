-- Englirise attendance v1: admin-recorded attendance for scheduled live sessions.
-- Parent access is read-only through the existing active parent_links token.

create table if not exists public.live_attendance (
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('present', 'absent', 'excused')),
  updated_at timestamptz not null default now(),
  recorded_by uuid not null default auth.uid() references auth.users(id),
  primary key (session_id, user_id)
);

create index if not exists live_attendance_user_updated_idx
  on public.live_attendance (user_id, updated_at desc);

alter table public.live_attendance enable row level security;
revoke all on public.live_attendance from public, anon;
grant select, insert, update, delete on public.live_attendance to authenticated;

drop policy if exists "Admins manage live attendance" on public.live_attendance;
create policy "Admins manage live attendance"
on public.live_attendance for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create or replace function public.parent_attendance(p_token uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $function$
declare
  v_uid uuid;
begin
  if p_token is null then return null; end if;
  select pl.user_id into v_uid
    from public.parent_links pl
   where pl.token = p_token and pl.active = true;
  if v_uid is null then return null; end if;

  return jsonb_build_object(
    'sessions', coalesce((
      select jsonb_agg(x.item order by x.starts_at desc)
        from (
          select s.starts_at,
                 jsonb_build_object(
                   'title', s.title,
                   'starts_at', s.starts_at,
                   'status', a.status,
                   'updated_at', a.updated_at
                 ) as item
            from public.live_attendance a
            join public.live_sessions s on s.id = a.session_id
           where a.user_id = v_uid
           order by s.starts_at desc
           limit 30
        ) x
    ), '[]'::jsonb),
    'present_count', (select count(*)::int from public.live_attendance a where a.user_id = v_uid and a.status = 'present'),
    'absent_count', (select count(*)::int from public.live_attendance a where a.user_id = v_uid and a.status = 'absent'),
    'excused_count', (select count(*)::int from public.live_attendance a where a.user_id = v_uid and a.status = 'excused')
  );
end;
$function$;

revoke all on function public.parent_attendance(uuid) from public;
grant execute on function public.parent_attendance(uuid) to anon, authenticated;
