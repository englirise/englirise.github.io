-- نظام الفواتير اليدوي — اشتراك بكود قصير + مراجعة يدوية من كريم.
-- مفيش تفعيل تلقائي، ومفيش أي حساب تاجر. التنفيذ: psql (مرة واحدة).

create table if not exists public.invoices (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,
  user_id       uuid not null references auth.users(id) on delete cascade,
  course_id     uuid not null references courses(id) on delete restrict,
  month_no      smallint not null check (month_no between 1 and 3),
  plan_slug     text not null default 'month1',
  amount_text   text not null,
  status        text not null default 'draft'
                check (status in ('draft','awaiting','activated','rejected')),
  method        text not null default 'vodafone_cash'
                check (method in ('vodafone_cash','fawry')),
  payer_ref     text,
  submitted_at  timestamptz,
  reviewed_by   uuid references auth.users(id),
  reviewed_at   timestamptz,
  reject_reason text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists invoices_user_idx   on public.invoices(user_id, created_at desc);
create index if not exists invoices_status_idx on public.invoices(status, submitted_at desc);

alter table public.invoices enable row level security;

-- الطالب: يشوف فواتيره بس، ويعمل فاتورة لنفسه بس وبحالة مسودة.
drop policy if exists "students read own invoices"   on public.invoices;
drop policy if exists "students create own invoice"  on public.invoices;
drop policy if exists "admins read all invoices"     on public.invoices;
create policy "students read own invoices"  on public.invoices for select to authenticated using (user_id = auth.uid());
create policy "students create own invoice" on public.invoices for insert to authenticated
  with check (user_id = auth.uid() and status = 'draft' and payer_ref is null);
create policy "admins read all invoices"    on public.invoices for select to authenticated using (is_admin());
-- مفيش سياسة update/delete للطالب خالص: تغيير الحالة بيحصل من الدوال تحت بس.

-- الطالب بيبعت رقم العملية: بس على فاتورته وهي مسودة.
create or replace function public.invoice_submit(p_code text, p_ref text, p_method text default 'vodafone_cash')
returns jsonb language plpgsql security definer set search_path = public as $$
declare inv public.invoices;
begin
  if auth.uid() is null then return jsonb_build_object('ok',false,'error','auth'); end if;
  if coalesce(trim(p_ref),'') = '' then return jsonb_build_object('ok',false,'error','ref_required'); end if;
  select * into inv from public.invoices where code = p_code and user_id = auth.uid() for update;
  if not found then return jsonb_build_object('ok',false,'error','not_found'); end if;
  if inv.status <> 'draft' then return jsonb_build_object('ok',false,'error','already_submitted'); end if;
  update public.invoices set status='awaiting', payer_ref=trim(p_ref),
         method=coalesce(p_method,'vodafone_cash'), submitted_at=now(), updated_at=now()
   where id = inv.id;
  return jsonb_build_object('ok',true,'code',inv.code,'status','awaiting');
end $$;

-- كريم بيفعّل: بيدّي الشهر للطالب + يقفل الفاتورة + يسجل مين فعّل وامتى.
create or replace function public.invoice_activate(p_code text, p_days int default 30)
returns jsonb language plpgsql security definer set search_path = public as $$
declare inv public.invoices; d int := coalesce(nullif(p_days,0),30);
begin
  if not is_admin() then return jsonb_build_object('ok',false,'error','forbidden'); end if;
  select * into inv from public.invoices where code = p_code for update;
  if not found then return jsonb_build_object('ok',false,'error','not_found'); end if;
  if inv.status = 'activated' then return jsonb_build_object('ok',false,'error','already_activated'); end if;
  insert into public.student_month_access(user_id, course_id, month_no, starts_at, expires_at, granted_by)
  values (inv.user_id, inv.course_id, inv.month_no, now(), now() + (d || ' days')::interval, auth.uid())
  on conflict (user_id, course_id, month_no) do update
     set starts_at = now(), expires_at = greatest(public.student_month_access.expires_at, now()) + (d || ' days')::interval,
         granted_by = auth.uid(), updated_at = now();
  update public.invoices set status='activated', reviewed_by=auth.uid(), reviewed_at=now(), updated_at=now()
   where id = inv.id;
  return jsonb_build_object('ok',true,'code',inv.code,'days',d);
end $$;

create or replace function public.invoice_reject(p_code text, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare inv public.invoices;
begin
  if not is_admin() then return jsonb_build_object('ok',false,'error','forbidden'); end if;
  if coalesce(trim(p_reason),'') = '' then return jsonb_build_object('ok',false,'error','reason_required'); end if;
  select * into inv from public.invoices where code = p_code for update;
  if not found then return jsonb_build_object('ok',false,'error','not_found'); end if;
  update public.invoices set status='rejected', reject_reason=trim(p_reason),
         reviewed_by=auth.uid(), reviewed_at=now(), updated_at=now() where id = inv.id;
  return jsonb_build_object('ok',true,'code',inv.code);
end $$;

-- توليد كود قصير من غير حروف متشابهة (0/O, 1/I)
create or replace function public.invoice_new_code() returns text
language plpgsql volatile as $$
declare alphabet text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; out text := ''; i int := 0;
begin
  for i in 1..6 loop
    out := out || substr(alphabet, 1 + floor(random()*length(alphabet))::int, 1);
  end loop;
  return out;
end $$;

revoke all on function public.invoice_submit(text,text,text) from public;
revoke all on function public.invoice_activate(text,int) from public;
revoke all on function public.invoice_reject(text,text) from public;
grant execute on function public.invoice_submit(text,text,text) to authenticated;
grant execute on function public.invoice_activate(text,int) to authenticated;
grant execute on function public.invoice_reject(text,text) to authenticated;

-- رقم المحفظة واسم صاحبها: بيتقروا من الإعدادات (app_settings) عن طريق دالة عامة،
-- عشان الطالب يشوفهم في الفاتورة من غير ما ياخد صلاحية قراءة على جدول الإعدادات.
create or replace function public.public_pay_info()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'wallet_number', coalesce((select value #>> '{}' from app_settings where key = 'pay_wallet_number'), ''),
    'wallet_name',   coalesce((select value #>> '{}' from app_settings where key = 'pay_wallet_name'), '')
  );
$$;
grant execute on function public.public_pay_info() to anon, authenticated;

-- صلاحيات الجدول للطلبة (RLS بتحدد الصفوف، والمنح ده بيسمح بالوصول للجدول أصلاً)
grant select, insert on public.invoices to authenticated;
grant execute on function public.invoice_new_code() to authenticated;
