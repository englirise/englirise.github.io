-- بدل ما القفل يوقف الطالب: بيطلب فتح من الجهاز الجديد، وكريم يوافق من اللوحة.
-- طلب واحد كل 24 ساعة لكل حساب. الموافقة بتحوّل الربط للجهاز الجديد،
-- والرفض بيسيب الجهاز القديم زي ما هو.

create table if not exists public.device_unlock_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  new_device_id text not null,
  new_label text,
  old_device_id text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid
);

create index if not exists device_unlock_requests_status_idx on public.device_unlock_requests(status, created_at desc);
create index if not exists device_unlock_requests_user_idx on public.device_unlock_requests(user_id, created_at desc);

alter table public.device_unlock_requests enable row level security;

drop policy if exists "own unlock requests read" on public.device_unlock_requests;
create policy "own unlock requests read" on public.device_unlock_requests
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

grant select on public.device_unlock_requests to authenticated;

-- الطالب يطلب فتح
create or replace function public.request_device_unlock(p_device_id text, p_label text default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.student_devices%rowtype;
  v_last timestamptz;
  v_pending public.device_unlock_requests%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'signed_out'); end if;
  if p_device_id is null or length(trim(p_device_id)) < 8 then
    return jsonb_build_object('ok', false, 'reason', 'bad_device');
  end if;

  select * into v_row from public.student_devices where user_id = v_uid;
  if not found then
    insert into public.student_devices (user_id, device_id, label)
    values (v_uid, trim(p_device_id), nullif(trim(coalesce(p_label,'')), ''));
    return jsonb_build_object('ok', true, 'bound', true);
  end if;
  if v_row.device_id = trim(p_device_id) then
    return jsonb_build_object('ok', true, 'bound', true);
  end if;

  select * into v_pending from public.device_unlock_requests
   where user_id = v_uid and status = 'pending' order by created_at desc limit 1;
  if found then
    return jsonb_build_object('ok', true, 'pending', true, 'since', v_pending.created_at);
  end if;

  select max(created_at) into v_last from public.device_unlock_requests where user_id = v_uid;
  if v_last is not null and v_last > now() - interval '24 hours' then
    return jsonb_build_object('ok', false, 'reason', 'too_soon', 'since', v_last);
  end if;

  insert into public.device_unlock_requests (user_id, new_device_id, new_label, old_device_id)
  values (v_uid, trim(p_device_id), nullif(trim(coalesce(p_label,'')), ''), v_row.device_id);

  return jsonb_build_object('ok', true, 'pending', true, 'since', now());
end $$;

-- الطالب يشوف حالة طلبه
create or replace function public.my_device_unlock_request()
returns jsonb
language sql
security definer
set search_path to 'public'
as $$
  select coalesce(
    (select jsonb_build_object('status', r.status, 'created_at', r.created_at, 'decided_at', r.decided_at)
       from public.device_unlock_requests r
      where r.user_id = auth.uid()
      order by r.created_at desc limit 1),
    '{}'::jsonb)
$$;

-- كريم يوافق أو يرفض
create or replace function public.decide_device_unlock(p_id uuid, p_approve boolean)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  r public.device_unlock_requests%rowtype;
begin
  if not public.is_admin() then raise exception 'الأدمن بس'; end if;
  select * into r from public.device_unlock_requests where id = p_id;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if r.status <> 'pending' then return jsonb_build_object('ok', false, 'reason', 'already', 'status', r.status); end if;

  if p_approve then
    update public.student_devices
       set device_id = r.new_device_id,
           label = coalesce(r.new_label, label),
           last_seen_at = now()
     where user_id = r.user_id;
  end if;

  update public.device_unlock_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         decided_at = now(),
         decided_by = auth.uid()
   where id = p_id;

  return jsonb_build_object('ok', true, 'status', case when p_approve then 'approved' else 'rejected' end);
end $$;

grant execute on function public.request_device_unlock(text, text) to authenticated;
grant execute on function public.my_device_unlock_request() to authenticated;
grant execute on function public.decide_device_unlock(uuid, boolean) to authenticated;

-- مفتاح عام للقفل نفسه (يقدر كريم يقفله خالص وقت الاختبارات)
insert into public.app_settings (key, value)
values ('device_lock_enabled', 'true'::jsonb)
on conflict (key) do nothing;

create or replace function public.feature_flags()
returns jsonb
language sql
security definer
set search_path to 'public'
as $$
  select jsonb_build_object(
    'tour', coalesce((select value from public.app_settings where key = 'tour_enabled'), 'true'::jsonb),
    'notify_grade10', coalesce((select value from public.app_settings where key = 'notify_grade10'), 'true'::jsonb),
    'notify_grade11', coalesce((select value from public.app_settings where key = 'notify_grade11'), 'true'::jsonb),
    'notify_grade12', coalesce((select value from public.app_settings where key = 'notify_grade12'), 'true'::jsonb),
    'weekly_summary', coalesce((select value from public.app_settings where key = 'weekly_summary_enabled'), 'false'::jsonb),
    'device_lock', coalesce((select value from public.app_settings where key = 'device_lock_enabled'), 'true'::jsonb)
  )
$$;

grant execute on function public.feature_flags() to anon, authenticated;
