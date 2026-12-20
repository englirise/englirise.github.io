-- وصول المحتوى بالشهر لحساب كريم الشخصي:
-- عمود content_admin (افتراضي true) بيقول هل الحساب الأدمن بيعدّي بوابة المحتوى ولا لأ.
-- لو false: الحساب يفضل أدمن كامل (لوحة التحكم وكل الصلاحيات)، لكن المحتوى بيتعامل
-- معاه زي أي طالب — يعني بوابات الشهر والشهور المقفولة بتشتغل عليه.
alter table public.profiles
  add column if not exists content_admin boolean not null default true;

-- هل الحساب بيعدّي بوابة المحتوى كأدمن؟ (افتراضي نعم، فمفيش أي حساب تاني بيتأثر)
create or replace function public.content_admin_ok()
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select coalesce((select p.content_admin from public.profiles p where p.id = auth.uid()), true);
$function$;

grant execute on function public.content_admin_ok() to authenticated;

-- 1) has_unit_subscription: الأدمن بيفتح كل الوحدات إلا لو content_admin = false
create or replace function public.has_unit_subscription(p_course uuid, p_unit integer)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
  select (public.is_admin() and public.content_admin_ok())
    or public.has_course_subscription(p_course)
    or exists (
      select 1 from public.student_month_access m
      where m.user_id = auth.uid()
        and m.course_id = p_course
        and p_unit between 1 and 6
        and m.month_no = ((p_unit + 1) / 2)::smallint
        and m.starts_at <= now()
        and m.expires_at > now()
    );
$function$;

-- 2) has_active_month_access: نفس الفكرة لبوابة الشهور
create or replace function public.has_active_month_access(p_course_id uuid, p_unit integer)
returns boolean
language sql
stable
set search_path to ''
as $function$
  select auth.uid() is not null
     and (
       (public.can_area('lessons', 'grade12') and public.content_admin_ok())
       or (
         p_unit between 1 and 6
         and (
           exists (
             select 1 from public.student_month_access a
             where a.user_id = auth.uid()
               and a.course_id = p_course_id
               and a.month_no = ((p_unit + 1) / 2)::smallint
               and a.starts_at <= now()
               and a.expires_at > now()
           )
           or exists (
             select 1 from public.course_access ca
             join public.courses c on c.id = ca.course_id
             where ca.user_id = auth.uid()
               and ca.course_id = p_course_id
               and c.published = true
               and (c.access_days is null
                    or ca.granted_at + make_interval(days => c.access_days) > now())
           )
         )
       )
     );
$function$;

-- 3) has_exam_subscription
create or replace function public.has_exam_subscription(p_exam uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
  select (public.is_admin() and public.content_admin_ok()) or exists (
    select 1
    from public.exams e
    join public.courses c on c.grade = e.grade and c.published
    where e.id = p_exam
      and public.has_unit_subscription(c.id, coalesce(e.bank_unit, 1))
  );
$function$;

-- 4) exam_month_access_allowed
create or replace function public.exam_month_access_allowed(p_exam_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select auth.uid() is not null
     and (
       (public.can_area('exams', 'grade12') and public.content_admin_ok())
       or not exists (
         select 1
         from public.exams e
         join public.courses c on c.grade = e.grade
         where e.id = p_exam_id
           and e.grade = 'grade12'
           and c.grade = 'grade12'
           and c.published = true
           and c.monthly_access_enabled = true
           and (
             (e.bank_unit between 1 and 6
               and not public.has_active_month_access(c.id, e.bank_unit::integer))
             or exists (
               select 1 from public.exam_questions q
               where q.exam_id = e.id
                 and q.unit between 1 and 6
                 and not public.has_active_month_access(c.id, q.unit::integer)
             )
           )
       )
     );
$function$;

-- 5) lesson_video: الفيديو مقفول على الحساب المحدود زي أي طالب
create or replace function public.lesson_video(p_lesson uuid)
returns text
language sql
stable
security definer
set search_path to 'public'
as $function$
  select case
           when public.is_admin() and public.content_admin_ok() then l.youtube_url
           when coalesce(l.is_free, false) then l.youtube_url
           when public.has_unit_subscription(l.course_id, coalesce(l.unit, 1))
                or exists (select 1 from public.lesson_unlocks u where u.lesson_id = l.id and u.user_id = auth.uid())
             then case when public.my_lesson_state(p_lesson) = 'open' then l.youtube_url else null end
           else null
         end
  from public.lessons l
  where l.id = p_lesson
    and l.published;
$function$;

-- 6) my_lesson_state: البوابة الرئيسية للدرس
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
  if exists (select 1 from public.admins a where a.user_id = v_uid) and public.content_admin_ok() then
    return 'open';
  end if;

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

notify pgrst, 'reload schema';
