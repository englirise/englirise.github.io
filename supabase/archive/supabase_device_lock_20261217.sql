-- قفل الجهاز الواحد: كل حساب طالب بيتربط بجهاز واحد.
-- الطالب اللي يدخل من جهاز تاني بيوقف لحد ما المدرس يعمل إعادة تعيين من اللوحة.
-- Rollback: supabase_device_lock_20261217_rollback.sql

create table if not exists public.student_devices (
  user_id uuid primary key references auth.users(id) on delete cascade,
  device_id text not null,
  label text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

alter table public.student_devices enable row level security;

-- الطالب يشوف ربطه هو بس، والأدمن يشوف الكل.
drop policy if exists sd_read on public.student_devices;
create policy sd_read on public.student_devices
  for select using (user_id = auth.uid() or public.is_admin());

-- كل الكتابة من الدوال تحت (security definer)، فمفيش صلاحيات كتابة مباشرة.
revoke all on public.student_devices from anon, authenticated;
grant select on public.student_devices to authenticated;

create or replace function public.bind_device(p_device_id text, p_label text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.student_devices%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'reason', 'signed_out');
  end if;
  if p_device_id is null or length(trim(p_device_id)) < 8 then
    return jsonb_build_object('ok', false, 'reason', 'bad_device');
  end if;

  select * into v_row from public.student_devices where user_id = v_uid;
  if not found then
    insert into public.student_devices (user_id, device_id, label)
    values (v_uid, trim(p_device_id), nullif(trim(coalesce(p_label, '')), ''));
    return jsonb_build_object('ok', true, 'bound', true);
  end if;

  if v_row.device_id = trim(p_device_id) then
    update public.student_devices set last_seen_at = now() where user_id = v_uid;
    return jsonb_build_object('ok', true, 'bound', true, 'same', true);
  end if;

  return jsonb_build_object(
    'ok', false, 'reason', 'other_device',
    'since', v_row.created_at, 'last_seen', v_row.last_seen_at, 'label', v_row.label
  );
end;
$$;

create or replace function public.admin_reset_device(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_n int;
begin
  if auth.uid() is null or not public.is_admin() then
    return jsonb_build_object('ok', false, 'reason', 'not_admin');
  end if;
  delete from public.student_devices where user_id = p_user_id;
  get diagnostics v_n = row_count;
  return jsonb_build_object('ok', true, 'cleared', v_n > 0);
end;
$$;

revoke all on function public.bind_device(text, text) from public, anon;
revoke all on function public.admin_reset_device(uuid) from public, anon;
grant execute on function public.bind_device(text, text) to authenticated;
grant execute on function public.admin_reset_device(uuid) to authenticated;
