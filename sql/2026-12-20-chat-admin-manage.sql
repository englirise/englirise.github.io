-- إدارة شات الطلبة من اللوحة: أرشفة محادثة، حذف محادثة، حذف رسالة.
-- كلها للأدمن بس (is_admin) وبتحدّث عدّادات المحادثة بعد الحذف.

create or replace function public.support_admin_archive_thread(p_thread uuid, p_archived boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return jsonb_build_object('ok', false, 'reason', 'not_admin'); end if;
  update public.support_threads set status = case when p_archived then 'archived' else 'open' end
   where id = p_thread;
  return jsonb_build_object('ok', true);
end; $$;

create or replace function public.support_admin_delete_thread(p_thread uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return jsonb_build_object('ok', false, 'reason', 'not_admin'); end if;
  delete from public.support_messages m where m.thread_id = p_thread;
  delete from public.support_threads t where t.id = p_thread;
  return jsonb_build_object('ok', true);
end; $$;

create or replace function public.support_admin_delete_message(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_thread uuid;
begin
  if not public.is_admin() then return jsonb_build_object('ok', false, 'reason', 'not_admin'); end if;
  select thread_id into v_thread from public.support_messages where id = p_id;
  delete from public.support_messages m where m.id = p_id;
  update public.support_threads t
     set last_at = coalesce((select max(m.created_at) from public.support_messages m where m.thread_id = v_thread), t.created_at)
   where t.id = v_thread;
  return jsonb_build_object('ok', true);
end; $$;

revoke all on function public.support_admin_archive_thread(uuid, boolean) from public;
revoke all on function public.support_admin_delete_thread(uuid) from public;
revoke all on function public.support_admin_delete_message(uuid) from public;
grant execute on function public.support_admin_archive_thread(uuid, boolean) to authenticated;
grant execute on function public.support_admin_delete_thread(uuid) to authenticated;
grant execute on function public.support_admin_delete_message(uuid) to authenticated;

-- القايمة بترجع حالة المحادثة كمان عشان نفلتر المؤرشفة
create or replace function public.support_admin_threads()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_out jsonb;
begin
  if not public.is_admin() then return jsonb_build_object('ok', false, 'reason', 'not_admin'); end if;
  select coalesce(jsonb_agg(x order by x->>'last_at' desc), '[]'::jsonb) into v_out from (
    select jsonb_build_object(
      'id', t.id, 'user_id', t.user_id, 'name', coalesce(p.full_name, 'طالب'),
      'grade', p.grade, 'unread', t.admin_unread, 'last_at', t.last_at,
      'status', t.status,
      'last', (select m.body from public.support_messages m where m.thread_id = t.id order by m.created_at desc limit 1),
      'last_sender', (select m.sender from public.support_messages m where m.thread_id = t.id order by m.created_at desc limit 1)
    ) as x
    from public.support_threads t left join public.profiles p on p.id = t.user_id
  ) s;
  return jsonb_build_object('ok', true, 'threads', v_out,
    'unread', (select coalesce(sum(admin_unread), 0) from public.support_threads where status <> 'archived'));
end; $$;
