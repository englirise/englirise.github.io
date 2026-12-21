-- 2026-12-21 — تفعيل الشهور للتلات صفوف + سجل للتجديد والإلغاء
--
-- 1) admin_grant_month_access كانت بترفض أي صف غير تالتة ثانوي
--    (monthly_access_not_configured_for_grade) مع إن القفل الشهري شغال على
--    التلات صفوف. بقت تقبل أي كورس منشور ومفعّل عليه monthly_access_enabled،
--    وشرط الطالب: نفس صف الكورس + approved.
-- 2) access_renewals كان فاضي تمامًا: مفيش دالة بتكتب فيه. ضفنا month_no
--    وaction، وبقى التجديد والإلغاء بيسجلوا فيه (grant / revoke) عشان يبانوا
--    في الشاشة والسجل.
--
-- مفيش أي تغيير في البيانات الموجودة، ومفيش صفوف بتتمسح.

-- ---------- أعمدة السجل ----------
alter table public.access_renewals
  add column if not exists month_no smallint,
  add column if not exists action text not null default 'renew';

comment on column public.access_renewals.action is 'renew = تجديد/تفعيل شهر، revoke = إلغاء اشتراك شهر';

-- الإلغاء مالوش تاريخ جديد، فالعمود لازم يقبل null.
alter table public.access_renewals
  alter column new_granted_at drop not null;

-- ---------- تجديد/تفعيل شهر ----------
create or replace function public.admin_grant_month_access(
  p_user_id uuid,
  p_course_id uuid,
  p_month_no smallint,
  p_days integer default 30
) returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_grade text;
  v_monthly boolean;
  v_unit_count integer;
  v_starts timestamptz;
  v_expires timestamptz;
  v_prev timestamptz;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'admin_only';
  end if;
  if p_user_id is null or p_course_id is null or p_month_no is null or p_month_no not between 1 and 3 then
    raise exception using errcode = '22023', message = 'invalid_month_access_request';
  end if;
  if p_days is null or p_days < 1 or p_days > 365 then
    raise exception using errcode = '22023', message = 'days_must_be_between_1_and_365';
  end if;

  select c.grade, c.monthly_access_enabled into v_grade, v_monthly
  from public.courses c
  where c.id = p_course_id and c.published = true;

  if v_grade is null then
    raise exception using errcode = '22023', message = 'published_course_not_found';
  end if;
  if v_monthly is not true then
    raise exception using errcode = '22023', message = 'monthly_access_not_configured_for_course';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = p_user_id and p.grade = v_grade and p.approved is true
  ) then
    raise exception using errcode = '22023', message = 'approved_student_of_that_grade_required';
  end if;

  select count(distinct l.unit)::integer into v_unit_count
  from public.lessons l
  where l.course_id = p_course_id
    and l.published = true
    and l.unit between ((p_month_no - 1) * 2 + 1) and (p_month_no * 2);

  if v_unit_count <> 2 then
    raise exception using errcode = '22023', message = 'month_must_have_both_published_units';
  end if;

  select a.expires_at into v_prev
  from public.student_month_access a
  where a.user_id = p_user_id and a.course_id = p_course_id and a.month_no = p_month_no;

  -- التجديد بيمدّ من آخر تاريخ لو الاشتراك لسه شغال، وغير كده يبدأ من دلوقتي.
  insert into public.student_month_access
    (user_id, course_id, month_no, starts_at, expires_at, granted_by, updated_at)
  values
    (p_user_id, p_course_id, p_month_no, now(), now() + make_interval(days => p_days), auth.uid(), now())
  on conflict (user_id, course_id, month_no)
  do update set
    starts_at = case
      when public.student_month_access.starts_at <= now()
       and public.student_month_access.expires_at > now()
      then public.student_month_access.starts_at
      else now()
    end,
    expires_at = greatest(public.student_month_access.expires_at, now()) + make_interval(days => p_days),
    granted_by = auth.uid(),
    updated_at = now()
  returning starts_at, expires_at into v_starts, v_expires;

  insert into public.access_renewals
    (user_id, course_id, renewed_by, days, previous_granted_at, new_granted_at, month_no, action)
  values
    (p_user_id, p_course_id, auth.uid(), p_days, v_prev, v_expires, p_month_no, 'renew');

  return jsonb_build_object('ok', true, 'month_no', p_month_no, 'starts_at', v_starts, 'expires_at', v_expires);
end;
$function$;

-- ---------- إلغاء شهر ----------
create or replace function public.admin_revoke_month_access(
  p_user_id uuid,
  p_course_id uuid,
  p_month_no smallint
) returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_count integer;
  v_prev timestamptz;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'admin_only';
  end if;
  if p_user_id is null or p_course_id is null or p_month_no not between 1 and 3 then
    raise exception using errcode = '22023', message = 'invalid_month_access_request';
  end if;

  select a.expires_at into v_prev
  from public.student_month_access a
  where a.user_id = p_user_id and a.course_id = p_course_id and a.month_no = p_month_no;

  delete from public.student_month_access
  where user_id = p_user_id and course_id = p_course_id and month_no = p_month_no;
  get diagnostics v_count = row_count;

  if v_count > 0 then
    insert into public.access_renewals
      (user_id, course_id, renewed_by, days, previous_granted_at, new_granted_at, month_no, action)
    values
      (p_user_id, p_course_id, auth.uid(), 0, v_prev, null, p_month_no, 'revoke');
  end if;

  return jsonb_build_object('ok', true, 'revoked', v_count > 0);
end;
$function$;

revoke all on function public.admin_grant_month_access(uuid, uuid, smallint, integer) from public, anon;
revoke all on function public.admin_revoke_month_access(uuid, uuid, smallint) from public, anon;
grant execute on function public.admin_grant_month_access(uuid, uuid, smallint, integer) to authenticated;
grant execute on function public.admin_revoke_month_access(uuid, uuid, smallint) to authenticated;

-- ---------- حذف سطر من السجل (الأدمن بس) ----------
-- السجل كان للقراءة بس. الأدمن بقى يقدر يشيل سطر من الشاشة، والحذف ده
-- مالوش أي علاقة بالاشتراك نفسه: بيشيل السطر من access_renewals وبس.
drop policy if exists "Admins delete access renewals" on public.access_renewals;
create policy "Admins delete access renewals" on public.access_renewals
  for delete to authenticated using (public.is_admin());

grant delete on public.access_renewals to authenticated;
