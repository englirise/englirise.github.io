-- لوحة التحكم: سيرفر الجزء اللي محتاج جداول جديدة.
-- 1) payment_codes: أكواد فودافون كاش — مبلغ + اللي بتفتحه (كورس كامل أو شهر) + صلاحية + حالة + مين استخدمها.
-- 2) student_messages: رسالة من المدرس لطالب واحد أو للكل.
-- 3) redeem_payment_code: الدالة الوحيدة اللي الطالب بيستخدم بيها كود. security definer،
--    بتتحقق من الحالة والصلاحية وبعدها بتفتح الوصول، ومفيش أي طريقة تانية للطالب يكتب.

create table if not exists public.payment_codes (
  code       text primary key check (char_length(code) between 6 and 40),
  kind       text not null default 'course' check (kind in ('course','month')),
  course_id  uuid references public.courses(id) on delete set null,
  month_no   smallint check (month_no is null or (month_no >= 1 and month_no <= 3)),
  amount     numeric(10,2) not null default 0 check (amount >= 0),
  days       integer not null default 30 check (days >= 1 and days <= 365),
  note       text,
  batch      text,
  status     text not null default 'available' check (status in ('available','used','void')),
  expires_at timestamp with time zone,
  created_at timestamp with time zone not null default now(),
  created_by uuid,
  used_by    uuid,
  used_at    timestamp with time zone,
  constraint payment_codes_month_needs_no check (kind <> 'month' or month_no is not null)
);
create index if not exists payment_codes_status_idx on public.payment_codes (status, created_at desc);

alter table public.payment_codes enable row level security;
drop policy if exists "Admins manage payment codes" on public.payment_codes;
create policy "Admins manage payment codes" on public.payment_codes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table if not exists public.student_messages (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid,
  body       text not null check (char_length(body) between 1 and 2000),
  created_by uuid,
  created_at timestamp with time zone not null default now(),
  read_at    timestamp with time zone
);
create index if not exists student_messages_user_idx on public.student_messages (user_id, created_at desc);

alter table public.student_messages enable row level security;
drop policy if exists "Admins manage student messages" on public.student_messages;
create policy "Admins manage student messages" on public.student_messages
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Students read own messages" on public.student_messages;
create policy "Students read own messages" on public.student_messages
  for select to authenticated using (user_id = auth.uid() or user_id is null);
drop policy if exists "Students mark own messages read" on public.student_messages;
create policy "Students mark own messages read" on public.student_messages
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.redeem_payment_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_row public.payment_codes%rowtype;
  v_granter uuid;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'login'); end if;

  select * into v_row from public.payment_codes
   where upper(code) = upper(btrim(p_code)) for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if v_row.status = 'used' then return jsonb_build_object('ok', false, 'reason', 'used'); end if;
  if v_row.status = 'void' then return jsonb_build_object('ok', false, 'reason', 'void'); end if;
  if v_row.expires_at is not null and v_row.expires_at < now() then
    return jsonb_build_object('ok', false, 'reason', 'expired');
  end if;
  if v_row.course_id is null then return jsonb_build_object('ok', false, 'reason', 'no_course'); end if;

  select coalesce(v_row.created_by, (select a.user_id from public.admins a limit 1)) into v_granter;

  if v_row.kind = 'month' then
    insert into public.student_month_access (user_id, course_id, month_no, starts_at, expires_at, granted_by)
    values (v_uid, v_row.course_id, v_row.month_no, now(), now() + make_interval(days => v_row.days), v_granter)
    on conflict (user_id, course_id, month_no) do update
      set expires_at = greatest(public.student_month_access.expires_at, excluded.expires_at),
          updated_at = now();
  else
    insert into public.course_access (user_id, course_id) values (v_uid, v_row.course_id)
    on conflict (user_id, course_id) do nothing;
  end if;

  update public.payment_codes
     set status = 'used', used_by = v_uid, used_at = now()
   where code = v_row.code;

  return jsonb_build_object('ok', true, 'kind', v_row.kind, 'course_id', v_row.course_id,
                            'month_no', v_row.month_no, 'days', v_row.days);
end;
$function$;
revoke all on function public.redeem_payment_code(text) from public;
grant execute on function public.redeem_payment_code(text) to authenticated;

-- PostgREST بيشتغل بدور authenticated، والجداول الجديدة محتاجة grant صريح.
grant select, insert, update, delete on public.payment_codes to authenticated;
grant select, insert, update, delete on public.student_messages to authenticated;
