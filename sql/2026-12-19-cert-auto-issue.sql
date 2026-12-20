-- إصدار الشهادة تلقائيًا من غير ما الطالب يضغط حاجة.
-- نفس شرط issue_course_certificate (كل الدروس + 60٪ في كل امتحانات الصف)،
-- بس بترجّع سبب بدل ما ترمي exception، عشان الصفحة تقدر تناديها في صمت.
create or replace function public.maybe_issue_course_certificate(p_course uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_grade text;
  v_title text;
  v_name text;
  v_total int;
  v_done int;
  v_exams int;
  v_passed int;
  v_serial text;
  v_row public.certificates%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'no_user'); end if;

  select c.grade, c.title into v_grade, v_title from public.courses c where c.id = p_course;
  if v_title is null then return jsonb_build_object('ok', false, 'reason', 'no_course'); end if;

  select * into v_row from public.certificates
   where student_id = v_uid and course_id = p_course and kind = 'course';
  if found then
    return jsonb_build_object('ok', true, 'issued', false, 'serial', v_row.serial, 'existing', true);
  end if;

  select coalesce(nullif(trim(p.full_name), ''), 'Student') into v_name
    from public.profiles p where p.id = v_uid;

  select count(*) into v_total from public.lessons l where l.course_id = p_course and l.published;
  select count(*) into v_done
    from public.lesson_progress lp
    join public.lessons l on l.id = lp.lesson_id
   where lp.user_id = v_uid and l.course_id = p_course and l.published;

  if v_total = 0 then return jsonb_build_object('ok', false, 'reason', 'no_lessons'); end if;
  if v_done < v_total then
    return jsonb_build_object('ok', false, 'reason', 'lessons', 'left', v_total - v_done);
  end if;

  select count(*) into v_exams from public.exams e where e.published and e.grade = v_grade;
  select count(*) into v_passed from public.exams e
   where e.published and e.grade = v_grade
     and exists (select 1 from public.exam_results r
                  where r.exam_id = e.id and r.user_id = v_uid
                    and r.total > 0 and (r.score::numeric / r.total) >= 0.6);
  if v_exams > 0 and v_passed < v_exams then
    return jsonb_build_object('ok', false, 'reason', 'exams', 'left', v_exams - v_passed);
  end if;

  v_serial := 'EG-' || to_char(now(), 'YY') || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));

  insert into public.certificates (student_id, course_id, student_name, course_title, serial, lessons_total, kind)
  values (v_uid, p_course, v_name, v_title, v_serial, v_total, 'course')
  returning * into v_row;

  return jsonb_build_object('ok', true, 'issued', true, 'serial', v_row.serial, 'existing', false);
end;
$function$;

revoke all on function public.maybe_issue_course_certificate(uuid) from public;
grant execute on function public.maybe_issue_course_certificate(uuid) to authenticated;
