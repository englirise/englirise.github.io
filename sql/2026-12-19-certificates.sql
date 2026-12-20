-- شهادة إتمام الكورس: إصدار + قراءة.
-- الشروط: الطالب خلّص كل دروس الكورس المنشورة، وعدّى (60٪ أو أكتر) كل امتحانات
-- صفه المنشورة. الرقم المسلسل بيتولد مرة واحدة ومبيتكررش، والشهادة بتتخزن في
-- جدول certificates اللي صفحة verify.html بتتحقق منه.

create or replace function public.issue_course_certificate(p_course uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $$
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
  if v_uid is null then raise exception 'لازم تكون مسجّل دخول'; end if;

  select c.grade, c.title into v_grade, v_title from public.courses c where c.id = p_course;
  if v_title is null then raise exception 'الكورس مش موجود'; end if;

  select coalesce(nullif(trim(p.full_name), ''), 'Student') into v_name
    from public.profiles p where p.id = v_uid;

  select count(*) into v_total from public.lessons l where l.course_id = p_course and l.published;
  select count(*) into v_done
    from public.lesson_progress lp
    join public.lessons l on l.id = lp.lesson_id
   where lp.user_id = v_uid and l.course_id = p_course and l.published;

  if v_total = 0 then raise exception 'الكورس لسه مفيهوش دروس'; end if;
  if v_done < v_total then
    raise exception 'لسه فاضل % درس في الكورس', (v_total - v_done);
  end if;

  select count(*) into v_exams from public.exams e
   where e.published and e.grade = v_grade;
  select count(*) into v_passed from public.exams e
   where e.published and e.grade = v_grade
     and exists (select 1 from public.exam_results r
                  where r.exam_id = e.id and r.user_id = v_uid
                    and r.total > 0 and (r.score::numeric / r.total) >= 0.6);
  if v_exams > 0 and v_passed < v_exams then
    raise exception 'لسه فاضل % امتحان من امتحانات صفك', (v_exams - v_passed);
  end if;

  select * into v_row from public.certificates
   where student_id = v_uid and course_id = p_course and kind = 'course';
  if found then
    return jsonb_build_object('ok', true, 'serial', v_row.serial, 'issued_at', v_row.issued_at, 'existing', true);
  end if;

  v_serial := 'EG-' || to_char(now(), 'YY') || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));

  insert into public.certificates (student_id, course_id, student_name, course_title, serial, lessons_total, kind)
  values (v_uid, p_course, v_name, v_title, v_serial, v_total, 'course')
  returning * into v_row;

  return jsonb_build_object('ok', true, 'serial', v_row.serial, 'issued_at', v_row.issued_at, 'existing', false);
end;
$$;

revoke all on function public.issue_course_certificate(uuid) from public;
grant execute on function public.issue_course_certificate(uuid) to authenticated;

-- شهادات الطالب نفسه (مع حالة الاستحقاق)
create or replace function public.my_certificates()
returns table(serial text, course_title text, issued_at timestamptz, revoked boolean, kind text)
language sql
security definer
set search_path to 'public','pg_temp'
as $$
  select c.serial, c.course_title, c.issued_at, c.revoked, c.kind
    from public.certificates c
   where c.student_id = auth.uid()
   order by c.issued_at desc;
$$;
grant execute on function public.my_certificates() to authenticated;

-- الأدمن: قايمة كل الشهادات وإلغاء أي واحدة
drop policy if exists "Admins manage certificates" on public.certificates;
create policy "Admins manage certificates" on public.certificates
  for all to authenticated using (is_admin()) with check (is_admin());

-- الصلاحيات: الأدمن محتاج يقرا ويعدّل (إلغاء شهادة) — الـRLS بتحدد الصفوف،
-- والـgrant ده بيسمح بالعملية نفسها.
grant select, update on public.certificates to authenticated;
