-- بوابة التسميع: الحصة متفتحش للطالب غير لما يخلّص الحصة اللي قبلها —
-- كويزها (زي الأول) + تسميع كلماتها (جديد).
--
-- المكان: جوه public.my_lesson_state، وهي اللي صفحة الدرس بتسألها قبل ما تفتح
-- أي حاجة، وlesson_video كمان مش بيبعت لينك الفيديو غير لما الحالة تبقى open.
-- يعني القفل على السيرفر، مش في الواجهة: فتح لينك الحصة على طول في المتصفح
-- بيرجع نفس الرسالة المقفولة.
--
-- التسميع بيتطلب بس لو الحصة اللي قبلها ليها ٥ كلمات أو أكتر في بنك كلمات
-- وحدتها (نفس شرط بوابة الإملاء)، عشان حصة مفيهاش كلمات ما تقفلش اللي بعدها.
-- والاستثناءات القديمة زي ما هي: الأدمن، وlesson_unlocks اليدوي من المدرس.

create or replace function public.my_lesson_state(p_lesson uuid)
returns text
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_req boolean;
  v_course uuid;
  v_pos integer;
  v_unit integer;
  v_free boolean;
  v_monthly boolean;
  v_prev uuid;
  v_ok boolean;
  v_words integer;
begin
  if v_uid is null then return 'locked'; end if;
  if exists (select 1 from public.admins a where a.user_id = v_uid) then return 'open'; end if;

  select l.requires_quiz_pass, l.course_id, l.position, l.unit, l.is_free, c.monthly_access_enabled
    into v_req, v_course, v_pos, v_unit, v_free, v_monthly
    from public.lessons l
    join public.courses c on c.id = l.course_id
   where l.id = p_lesson and l.published and c.published;

  if v_req is null then return 'locked'; end if;
  if v_monthly and not coalesce(v_free, false)
     and not public.has_active_month_access(v_course, v_unit) then
    return 'locked';
  end if;
  if v_req is false then return 'open'; end if;
  if exists (select 1 from public.lesson_unlocks u where u.lesson_id = p_lesson and u.user_id = v_uid) then return 'open'; end if;

  select l.id into v_prev
    from public.lessons l
   where l.course_id = v_course and l.position < v_pos
   order by l.position desc limit 1;
  if v_prev is null then return 'open'; end if;

  select exists (
    select 1 from public.lesson_quiz_results r
    where r.lesson_id = v_prev and r.user_id = v_uid and r.total > 0
      and (r.score * 100.0 / r.total) >= public.lesson_pass_percent()
  ) into v_ok;
  if not v_ok then return 'locked'; end if;

  /* تسميع الحصة اللي قبلها */
  select count(*) into v_words
    from public.vocab_words w
    join public.lessons pl on pl.id = v_prev
    join public.courses pc on pc.id = pl.course_id
   where w.grade = pc.grade and w.unit = pl.unit;

  if v_words >= 5 then
    select exists (
      select 1 from public.lesson_dictation_results d
      where d.lesson_id = v_prev and d.user_id = v_uid and d.total > 0
        and (d.correct * 100.0 / d.total) >= 60
    ) into v_ok;
    if not v_ok then return 'locked'; end if;
  end if;

  return 'open';
end;
$function$;

-- rollback: أعد تعريف الدالة من غير بلوك «تسميع الحصة اللي قبلها».
