-- شهادة «إتقان التثبيت»: نفس نظام الشهادات الموجود (certificates + verify_certificate)
-- بنوع جديد kind = 'consolidation'، وبنفس شكل الرقم EG-YY-XXXXXX. مفيش نظام سيريال جديد.
--
-- 1) عمود النوع + قيد يمنع أي قيمة غريبة.
-- 2) الشهادة بقت ممكن يكون للطالب شهادة إتمام كورس وشهادة إتقان تثبيت لنفس الكورس،
--    فالقيد القديم (student_id, course_id) بيتشال ويتحول لـ (student_id, course_id, kind).
-- 3) دالة إصدار بتتحقق من الإتقان الأول (نفس منطق consolidation_summary).

alter table public.certificates
  add column if not exists kind text not null default 'course';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'certificates_kind_check') then
    alter table public.certificates
      add constraint certificates_kind_check check (kind in ('course', 'consolidation'));
  end if;
end $$;

alter table public.certificates
  drop constraint if exists certificates_student_id_course_id_key;

create unique index if not exists certificates_student_course_kind_key
  on public.certificates (student_id, course_id, kind);

-- صفحة التحقق تعرض نوع الشهادة.
create or replace function public.verify_certificate(p_serial text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_row public.certificates%rowtype;
begin
  if p_serial is null or length(trim(p_serial)) < 4 then
    return jsonb_build_object('found', false);
  end if;
  select * into v_row from public.certificates
   where upper(serial) = upper(trim(p_serial)) limit 1;
  if not found then
    return jsonb_build_object('found', false);
  end if;
  return jsonb_build_object(
    'found', true,
    'valid', not v_row.revoked,
    'student_name', v_row.student_name,
    'course_title', v_row.course_title,
    'issued_at', v_row.issued_at,
    'serial', v_row.serial,
    'kind', v_row.kind,
    'kind_label', case when v_row.kind = 'consolidation' then 'إتقان التثبيت' else 'إتمام كورس' end
  );
end;
$function$;

create or replace function public.consolidation_issue_certificate(p_course_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_uid uuid := auth.uid();
  v_row public.certificates%rowtype;
  v_course public.courses%rowtype;
  v_name text;
  v_sum jsonb;
  v_pct int;
  v_closed int;
  v_answered int;
  v_weeks_done int;
  v_weeks_needed int;
begin
  if v_uid is null then
    raise exception using errcode = '42501', message = 'login_required';
  end if;

  select * into v_course from public.courses where id = p_course_id;
  if not found then
    raise exception using errcode = '22023', message = 'course_not_found';
  end if;

  /* نفس منطق الاستحقاق اللي في consolidation_summary، عشان مايبقاش فيه رقمين. */
  v_sum := public.consolidation_summary(p_course_id);
  v_pct := coalesce((v_sum->>'pct')::int, 0);
  v_closed := coalesce((v_sum->>'closed')::int, 0);
  v_answered := coalesce((v_sum->>'answered')::int, 0);
  v_weeks_done := coalesce((v_sum->>'weeks_done')::int, 0);
  v_weeks_needed := coalesce((v_sum->>'weeks_needed')::int, 0);

  if not coalesce((v_sum->>'mastery')::boolean, false) then
    return jsonb_build_object('ok', false, 'reason', 'not_mastered',
                              'pct', v_pct, 'closed', v_closed, 'answered', v_answered,
                              'weeks_done', v_weeks_done, 'weeks_needed', v_weeks_needed);
  end if;

  select * into v_row from public.certificates
   where student_id = v_uid and course_id = p_course_id and kind = 'consolidation';
  if found then
    return jsonb_build_object('ok', true, 'kind', 'consolidation', 'existing', true,
                              'serial', v_row.serial, 'issued_at', v_row.issued_at,
                              'student_name', v_row.student_name, 'course_title', v_row.course_title,
                              'pct', v_pct, 'closed', v_closed, 'answered', v_answered,
                              'weeks_done', v_weeks_done, 'weeks_needed', v_weeks_needed);
  end if;

  select coalesce(nullif(trim(p.full_name), ''), 'طالب Englirise') into v_name
    from public.profiles p where p.id = v_uid;
  if v_name is null then v_name := 'طالب Englirise'; end if;

  insert into public.certificates (student_id, course_id, student_name, course_title, serial, lessons_total, kind)
  values (v_uid, p_course_id, v_name, v_course.title,
          'EG-' || to_char(now(), 'YY') || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)),
          0, 'consolidation')
  returning * into v_row;

  return jsonb_build_object('ok', true, 'kind', 'consolidation', 'existing', false,
                            'serial', v_row.serial, 'issued_at', v_row.issued_at,
                            'student_name', v_row.student_name, 'course_title', v_row.course_title,
                            'pct', v_pct, 'closed', v_closed, 'answered', v_answered,
                            'weeks_done', v_weeks_done, 'weeks_needed', v_weeks_needed);
end;
$fn$;

revoke all on function public.consolidation_issue_certificate(uuid) from public;
grant execute on function public.consolidation_issue_certificate(uuid) to authenticated;

-- rollback:
--   drop function if exists public.consolidation_issue_certificate(uuid);
--   drop index if exists public.certificates_student_course_kind_key;
--   alter table public.certificates add constraint certificates_student_id_course_id_key unique (student_id, course_id);
--   alter table public.certificates drop constraint if exists certificates_kind_check;
--   alter table public.certificates drop column if exists kind;
