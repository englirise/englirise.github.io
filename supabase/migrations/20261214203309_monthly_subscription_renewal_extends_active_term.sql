-- Renewals extend an active monthly subscription instead of resetting its expiry.
-- Expired or new subscriptions start from the current time. Student progress is untouched.
create or replace function public.admin_grant_month_access(
  p_user_id uuid,
  p_course_id uuid,
  p_month_no smallint,
  p_days integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_grade text;
  v_unit_count integer;
  v_starts timestamptz;
  v_expires timestamptz;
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

  select c.grade into v_grade
  from public.courses c
  where c.id = p_course_id and c.published = true;

  if v_grade is null then
    raise exception using errcode = '22023', message = 'published_course_not_found';
  end if;
  if v_grade <> 'grade12' then
    raise exception using errcode = '22023', message = 'monthly_access_not_configured_for_grade';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = p_user_id and p.grade = v_grade and p.approved is true
  ) then
    raise exception using errcode = '22023', message = 'approved_grade12_student_required';
  end if;

  select count(distinct l.unit)::integer into v_unit_count
  from public.lessons l
  where l.course_id = p_course_id
    and l.published = true
    and l.unit between ((p_month_no - 1) * 2 + 1) and (p_month_no * 2);

  if v_unit_count <> 2 then
    raise exception using errcode = '22023', message = 'month_must_have_both_published_units';
  end if;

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

  return jsonb_build_object('ok', true, 'month_no', p_month_no, 'starts_at', v_starts, 'expires_at', v_expires);
end;
$function$;
