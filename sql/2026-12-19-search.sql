-- بحث شامل للطالب: دروس + امتحانات + كلمات الوحدات + أسئلة التمارين.
-- الدالة security definer وبتفلتر بنفسها: الطالب بيشوف بس الدروس اللي ليه وصول
-- ليها (اشتراك أو درس مجاني)، وامتحانات صفه، وكلمات صفه، وأسئلة الدروس المتاحة.
-- كده البحث ميقدرش يسرّب محتوى مقفول حتى لو الطالب عدّل الطلب.

create or replace function public.search_all(p_q text)
returns table(kind text, title text, snippet text, href text, extra text)
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_uid uuid := auth.uid();
  v_grade text;
  v_q text := '%' || lower(trim(coalesce(p_q, ''))) || '%';
  v_ok boolean;
begin
  if length(trim(coalesce(p_q, ''))) < 2 then return; end if;

  select p.grade into v_grade from public.profiles p where p.id = v_uid;

  -- الدروس: المتاح للطالب بس (اشتراك في الكورس أو درس مجاني)
  return query
    select 'lesson'::text,
           l.title,
           coalesce(nullif(l.description, ''), 'درس في ' || coalesce(c.title, '')),
           'course.html#l-' || l.id::text,
           coalesce(c.title, '')
      from public.lessons l
      join public.courses c on c.id = l.course_id
     where l.published
       and (lower(l.title) like v_q or lower(coalesce(l.description,'')) like v_q)
       and (l.is_free
            or exists (select 1 from public.course_access a where a.user_id = v_uid and a.course_id = l.course_id))
     limit 20;

  -- الامتحانات: امتحانات صف الطالب المنشورة
  if v_grade is not null then
    return query
      select 'exam'::text,
             e.title,
             coalesce(nullif(e.description, ''), 'امتحان ' || e.grade),
             'course.html#tab-exams',
             'امتحان'
        from public.exams e
       where e.published and e.grade = v_grade
         and (lower(e.title) like v_q or lower(coalesce(e.description,'')) like v_q)
       limit 10;

    -- كلمات الوحدات
    return query
      select 'word'::text,
             v.word,
             v.meaning || coalesce(' — ' || nullif(v.example,''), ''),
             'course.html#tab-words',
             'الوحدة ' || coalesce(v.unit::text, '')
        from public.vocab_words v
       where v.grade = v_grade
         and (lower(v.word) like v_q or lower(v.meaning) like v_q)
       limit 20;
  end if;

  -- أسئلة التمارين: بس للدروس اللي الطالب شايفها
  return query
    select 'question'::text,
           left(q.question, 120),
           coalesce(l.title, 'تمرين'),
           'course.html#l-' || q.lesson_id::text,
           'سؤال في التمرين'
      from public.lesson_quiz_questions q
      join public.lessons l on l.id = q.lesson_id
     where l.published
       and lower(q.question) like v_q
       and (l.is_free
            or exists (select 1 from public.course_access a where a.user_id = v_uid and a.course_id = l.course_id))
     limit 20;
end;
$$;

revoke all on function public.search_all(text) from public;
grant execute on function public.search_all(text) to authenticated;
