-- دردشة المنصة: الطالب يبعت رسالة، كريم يرد من لوحة التحكم، والرد يظهر في نفس الشات.
-- الحماية: الطالب بيشوف شاته بس، والأدمن بيشوف الكل (RLS + دوال SECURITY DEFINER).

create table if not exists public.support_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  student_unread int not null default 0,
  admin_unread int not null default 0,
  status text not null default 'open'
);
create unique index if not exists support_threads_user_idx on public.support_threads(user_id);

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.support_threads(id) on delete cascade,
  sender text not null check (sender in ('student','admin')),
  body text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists support_messages_thread_idx on public.support_messages(thread_id, created_at);

create table if not exists public.support_replies (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  body text not null,
  position int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.support_threads enable row level security;
alter table public.support_messages enable row level security;
alter table public.support_replies enable row level security;

drop policy if exists support_threads_own on public.support_threads;
create policy support_threads_own on public.support_threads
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists support_threads_admin on public.support_threads;
create policy support_threads_admin on public.support_threads
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists support_messages_read on public.support_messages;
create policy support_messages_read on public.support_messages
  for select to authenticated using (
    public.is_admin() or exists (
      select 1 from public.support_threads t where t.id = support_messages.thread_id and t.user_id = auth.uid()
    )
  );

drop policy if exists support_replies_read on public.support_replies;
create policy support_replies_read on public.support_replies
  for select to authenticated using (published = true or public.is_admin());

drop policy if exists support_replies_admin on public.support_replies;
create policy support_replies_admin on public.support_replies
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.support_threads, public.support_messages, public.support_replies to authenticated;
grant insert, update, delete on public.support_replies to authenticated;

-- الطالب: يبعت رسالة (وبنفتح له شات لو مش موجود)
create or replace function public.support_send(p_body text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_uid uuid := auth.uid();
  v_t public.support_threads%rowtype;
  v_msg uuid;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'signed_out'); end if;
  if p_body is null or length(btrim(p_body)) = 0 then
    return jsonb_build_object('ok', false, 'reason', 'empty');
  end if;
  select * into v_t from public.support_threads where user_id = v_uid;
  if not found then
    insert into public.support_threads(user_id) values (v_uid) returning * into v_t;
  end if;
  insert into public.support_messages(thread_id, sender, body)
  values (v_t.id, 'student', left(btrim(p_body), 2000)) returning id into v_msg;
  update public.support_threads
     set last_at = now(), admin_unread = admin_unread + 1, status = 'open'
   where id = v_t.id;
  return jsonb_build_object('ok', true, 'thread', v_t.id, 'message', v_msg);
end;
$$;

-- الأدمن: يرد على شات
create or replace function public.support_reply(p_thread uuid, p_body text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_msg uuid;
begin
  if not public.is_admin() then return jsonb_build_object('ok', false, 'reason', 'not_admin'); end if;
  if p_body is null or length(btrim(p_body)) = 0 then
    return jsonb_build_object('ok', false, 'reason', 'empty');
  end if;
  insert into public.support_messages(thread_id, sender, body)
  values (p_thread, 'admin', left(btrim(p_body), 2000)) returning id into v_msg;
  update public.support_threads
     set last_at = now(), student_unread = student_unread + 1
   where id = p_thread;
  return jsonb_build_object('ok', true, 'message', v_msg);
end;
$$;

-- الطالب: شاته + رسايلها + تصفير العدّاد
create or replace function public.support_my_thread()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_uid uuid := auth.uid();
  v_t public.support_threads%rowtype;
  v_msgs jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'signed_out'); end if;
  select * into v_t from public.support_threads where user_id = v_uid;
  if not found then
    return jsonb_build_object('ok', true, 'thread', null, 'messages', '[]'::jsonb, 'unread', 0);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'sender', m.sender, 'body', m.body, 'at', m.created_at) order by m.created_at), '[]'::jsonb)
    into v_msgs from public.support_messages m where m.thread_id = v_t.id;
  update public.support_messages set read_at = now()
   where thread_id = v_t.id and sender = 'admin' and read_at is null;
  update public.support_threads set student_unread = 0 where id = v_t.id;
  return jsonb_build_object('ok', true, 'thread', v_t.id, 'messages', v_msgs, 'unread', v_t.student_unread);
end;
$$;

-- عدّاد الجرس للطالب
create or replace function public.support_my_unread()
returns int language sql stable security definer set search_path to 'public' as $$
  select coalesce((select student_unread from public.support_threads where user_id = auth.uid()), 0);
$$;

-- الأدمن: قايمة الشاتات
create or replace function public.support_admin_threads()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_out jsonb;
begin
  if not public.is_admin() then return jsonb_build_object('ok', false, 'reason', 'not_admin'); end if;
  select coalesce(jsonb_agg(x order by x->>'last_at' desc), '[]'::jsonb) into v_out from (
    select jsonb_build_object(
      'id', t.id,
      'user_id', t.user_id,
      'name', coalesce(p.full_name, 'طالب'),
      'grade', p.grade,
      'unread', t.admin_unread,
      'last_at', t.last_at,
      'last', (select m.body from public.support_messages m where m.thread_id = t.id order by m.created_at desc limit 1),
      'last_sender', (select m.sender from public.support_messages m where m.thread_id = t.id order by m.created_at desc limit 1)
    ) as x
    from public.support_threads t left join public.profiles p on p.id = t.user_id
  ) s;
  return jsonb_build_object('ok', true, 'threads', v_out,
    'unread', (select coalesce(sum(admin_unread), 0) from public.support_threads));
end;
$$;

-- الأدمن: رسايل شات + تصفير عدّاده
create or replace function public.support_admin_messages(p_thread uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_msgs jsonb;
begin
  if not public.is_admin() then return jsonb_build_object('ok', false, 'reason', 'not_admin'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'sender', m.sender, 'body', m.body, 'at', m.created_at) order by m.created_at), '[]'::jsonb)
    into v_msgs from public.support_messages m where m.thread_id = p_thread;
  update public.support_messages set read_at = now()
   where thread_id = p_thread and sender = 'student' and read_at is null;
  update public.support_threads set admin_unread = 0 where id = p_thread;
  return jsonb_build_object('ok', true, 'messages', v_msgs);
end;
$$;

grant execute on function public.support_send(text) to authenticated;
grant execute on function public.support_reply(uuid, text) to authenticated;
grant execute on function public.support_my_thread() to authenticated;
grant execute on function public.support_my_unread() to authenticated;
grant execute on function public.support_admin_threads() to authenticated;
grant execute on function public.support_admin_messages(uuid) to authenticated;

-- ردود جاهزة افتراضية (كريم بيعدّلها من اللوحة)
insert into public.support_replies(label, body, position)
select * from (values
  ('الاشتراك بيتفعل إزاي', 'الاشتراك بيتفعل بعد ما تبعت إيصال الدفع على واتساب، وخلال دقايق بيتفتح لك الشهر اللي اخترته.', 1),
  ('ميعاد الحصة', 'مواعيد الحصص بتتحدد كل أسبوع على جروب الصف، وهتلاقيها كمان في تاب «خطتي».', 2),
  ('نسيت كلمة المرور', 'من صفحة الدخول اضغط «نسيت كلمة المرور» وهتلاقي رسالة فيها طريقة استرجاعها.', 3)
) v(label, body, position)
where not exists (select 1 from public.support_replies);

notify pgrst, 'reload schema';
