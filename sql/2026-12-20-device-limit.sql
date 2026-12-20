-- عدد الأجهزة المسموح للطالب: إعداد في اللوحة (1/2/3/مفتوح، الافتراضي 2).
-- التخزين في app_settings بمفتاح device_limit، والقراءة من دالة device_limit().
-- الكتابة للأدمن بس (دالة admin_set_device_limit)، والطالب ما يقدرش يغيّره.

-- 1) الجهاز بقى صف لكل جهاز، مش صف واحد للطالب
alter table public.student_devices drop constraint if exists student_devices_pkey;
alter table public.student_devices add constraint student_devices_pkey primary key (user_id, device_id);

-- 2) القيمة الافتراضية
insert into public.app_settings(key, value) values ('device_limit', to_jsonb('2'::text))
on conflict (key) do nothing;

-- 3) قراءة الحد: 0 = مفتوح
create or replace function public.device_limit()
returns int language sql stable security definer set search_path to 'public' as $$
  select coalesce((
    select case (value #>> '{}')
      when 'unlimited' then 0
      when 'open' then 0
      when '1' then 1
      when '2' then 2
      when '3' then 3
      else 2 end
    from public.app_settings where key = 'device_limit'
  ), 2);
$$;

-- 4) ربط الجهاز: يسمح بعدد الأجهزة المسموح، والأدمن مستثنى
create or replace function public.bind_device(p_device_id text, p_label text default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_uid uuid := auth.uid();
  v_lim int;
  v_cnt int;
  v_row public.student_devices%rowtype;
  v_devs jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'reason', 'signed_out');
  end if;
  if p_device_id is null or length(trim(p_device_id)) < 8 then
    return jsonb_build_object('ok', false, 'reason', 'bad_device');
  end if;

  select * into v_row from public.student_devices
   where user_id = v_uid and device_id = trim(p_device_id);
  if found then
    update public.student_devices set last_seen_at = now()
     where user_id = v_uid and device_id = trim(p_device_id);
    return jsonb_build_object('ok', true, 'bound', true, 'same', true);
  end if;

  /* الأدمن والمساعدين مش بيتقفلوا */
  if public.is_admin() then
    insert into public.student_devices (user_id, device_id, label)
    values (v_uid, trim(p_device_id), nullif(trim(coalesce(p_label, '')), ''))
    on conflict (user_id, device_id) do update set last_seen_at = now();
    return jsonb_build_object('ok', true, 'bound', true);
  end if;

  v_lim := public.device_limit();
  select count(*) into v_cnt from public.student_devices where user_id = v_uid;
  if v_lim > 0 and v_cnt >= v_lim then
    select jsonb_agg(jsonb_build_object('label', label, 'since', created_at, 'last_seen', last_seen_at))
      into v_devs from public.student_devices where user_id = v_uid;
    return jsonb_build_object('ok', false, 'reason', 'other_device', 'limit', v_lim, 'devices', coalesce(v_devs, '[]'::jsonb));
  end if;

  insert into public.student_devices (user_id, device_id, label)
  values (v_uid, trim(p_device_id), nullif(trim(coalesce(p_label, '')), ''))
  on conflict (user_id, device_id) do update set last_seen_at = now();
  return jsonb_build_object('ok', true, 'bound', true);
end;
$$;

-- 5) موافقة الأدمن على فتح جهاز: بيضيف الجهاز الجديد، ولو زاد عن الحد بيشيل الأقدم
create or replace function public.decide_device_unlock(p_id uuid, p_approve boolean)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  r public.device_unlock_requests%rowtype;
  v_lim int;
begin
  if not public.is_admin() then raise exception 'الأدمن بس'; end if;
  select * into r from public.device_unlock_requests where id = p_id;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if r.status <> 'pending' then return jsonb_build_object('ok', false, 'reason', 'already', 'status', r.status); end if;

  if p_approve then
    insert into public.student_devices (user_id, device_id, label, last_seen_at)
    values (r.user_id, r.new_device_id, r.new_label, now())
    on conflict (user_id, device_id) do update
      set last_seen_at = now(), label = coalesce(excluded.label, public.student_devices.label);

    v_lim := public.device_limit();
    if v_lim > 0 then
      delete from public.student_devices d
       where d.user_id = r.user_id
         and d.device_id in (
           select device_id from public.student_devices
            where user_id = r.user_id
            order by last_seen_at asc
            limit greatest(0, (select count(*) from public.student_devices where user_id = r.user_id) - v_lim)
         );
    end if;
  end if;

  update public.device_unlock_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         decided_at = now()
   where id = p_id;

  return jsonb_build_object('ok', true, 'status', case when p_approve then 'approved' else 'rejected' end);
end;
$$;

-- 6) الأدمن بيغيّر الحد
create or replace function public.admin_set_device_limit(p_limit text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null or not public.is_admin() then
    return jsonb_build_object('ok', false, 'reason', 'not_admin');
  end if;
  if p_limit not in ('1', '2', '3', 'unlimited') then
    return jsonb_build_object('ok', false, 'reason', 'bad_value');
  end if;
  insert into public.app_settings (key, value, updated_at)
  values ('device_limit', to_jsonb(p_limit), now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
  return jsonb_build_object('ok', true, 'limit', public.device_limit());
end;
$$;

-- 7) الأدمن بيفصل جهاز واحد بعينه
create or replace function public.admin_remove_device(p_user_id uuid, p_device_id text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_n int;
begin
  if auth.uid() is null or not public.is_admin() then
    return jsonb_build_object('ok', false, 'reason', 'not_admin');
  end if;
  delete from public.student_devices where user_id = p_user_id and device_id = p_device_id;
  get diagnostics v_n = row_count;
  return jsonb_build_object('ok', true, 'removed', v_n);
end;
$$;

-- 8) الأجهزة المرتبطة بأي طالب (للّوحة)
create or replace function public.admin_student_devices(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_out jsonb;
begin
  if auth.uid() is null or not public.is_admin() then
    return jsonb_build_object('ok', false, 'reason', 'not_admin');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('device_id', device_id, 'label', label, 'since', created_at, 'last_seen', last_seen_at) order by created_at), '[]'::jsonb)
    into v_out from public.student_devices where user_id = p_user_id;
  return jsonb_build_object('ok', true, 'devices', v_out, 'limit', public.device_limit());
end;
$$;

grant execute on function public.device_limit() to anon, authenticated;
grant execute on function public.bind_device(text, text) to authenticated;
grant execute on function public.decide_device_unlock(uuid, boolean) to authenticated;
grant execute on function public.admin_set_device_limit(text) to authenticated;
grant execute on function public.admin_remove_device(uuid, text) to authenticated;
grant execute on function public.admin_student_devices(uuid) to authenticated;

notify pgrst, 'reload schema';
