-- كود فودافون بقى بيفعّل الحساب كمان، مش بيفتح المحتوى بس.
-- قبل كده: الطالب بيدخل كود صح، الكورس يتفتح له، بس حسابه يفضل "بانتظار موافقة الأستاذ"
-- (سياسة "Approved students only") فمش بيشوف حاجة. دلوقتي الكود الصحيح بيفعّل الحساب
-- مع الفتح، لأن اللي دفع خلاص مش منطقي يستنى موافقة يدوية.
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

  /* تفعيل الحساب نفسه بعد ما الدفع اتأكد */
  update public.profiles set approved = true where id = v_uid and approved is not true;

  return jsonb_build_object('ok', true, 'kind', v_row.kind, 'course_id', v_row.course_id,
                            'month_no', v_row.month_no, 'days', v_row.days);
end;
$function$;
revoke all on function public.redeem_payment_code(text) from public;
grant execute on function public.redeem_payment_code(text) to authenticated;
