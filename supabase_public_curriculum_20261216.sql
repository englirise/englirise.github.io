-- استكشف المنهج: وحدات المنهج وأسماء الدروس المنشورة لأي صف، للزائر وللطالب
-- اللي مش مشترك في الصف ده. الوظيفة آمنة للزائر: security definer بترجع أرقام
-- الوحدات وأسماء الدروس المنشورة فقط — مفيش ids ولا لينكات فيديو ولا ملفات ولا
-- محتوى. الصف اللي مفيهوش دروس منشورة بيرجع units فاضية و lessons = 0.
create or replace function public.public_curriculum(p_grade text)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with c as (
    select id from public.courses
    where grade = p_grade and published = true
    limit 1
  ), l as (
    select left(le.title, 200) as title, le.unit, le.position, le.id
    from public.lessons le
    join c on c.id = le.course_id
    where le.published = true
  )
  select jsonb_build_object(
    'grade', p_grade,
    'units', coalesce((
      select jsonb_agg(jsonb_build_object('u', s.u, 'lessons', s.titles) order by s.u)
      from (select unit as u, jsonb_agg(title order by position, title) as titles
            from l where unit is not null group by unit) s), '[]'::jsonb),
    'lessons', (select count(*) from l),
    'questions', (select count(*) from public.lesson_quiz_questions q join l on l.id = q.lesson_id),
    'files', (select count(*) from public.lesson_files f join l on l.id = f.lesson_id)
  );
$$;

revoke all on function public.public_curriculum(text) from public;
grant execute on function public.public_curriculum(text) to anon, authenticated;

-- rollback: drop function public.public_curriculum(text);
