-- أعداد الدروس والامتحانات المنشورة للزائر (كروت الصفوف في صفحة الأسعار والكورسات).
-- الزائر مش مسموح له يقرا lessons/exams مباشرة (401)، فالدالة دي بترجّع الأعداد بس،
-- من غير أي صلاحية قراءة جديدة على الجدولين.
create or replace function public.public_counts()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'lessons', coalesce((
      select jsonb_object_agg(course_id::text, n)
      from (select course_id, count(*)::int as n from public.lessons where published group by course_id) x
    ), '{}'::jsonb),
    'exams', coalesce((
      select jsonb_object_agg(grade, n)
      from (select grade, count(*)::int as n from public.exams where published group by grade) y
    ), '{}'::jsonb),
    'skills', (select count(*)::int from public.skill_lessons where published)
  );
$$;

revoke all on function public.public_counts() from public;
grant execute on function public.public_counts() to anon, authenticated;
