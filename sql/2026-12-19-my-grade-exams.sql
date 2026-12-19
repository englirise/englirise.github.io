-- عدد امتحانات الصف للطالب نفسه: كام منشور وكام متاح له.
-- RLS على exams بتخفي الامتحانات المقفولة على غير المشتركين، فالصفحة كانت بتقول
-- «مفيش امتحانات» وهي فيه. الدالة دي بترجّع أرقام بس (مفيش أي بيانات امتحان)،
-- ولصف الطالب نفسه فقط.
create or replace function public.my_grade_exams_overview()
returns jsonb
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  with me as (
    select grade from public.profiles where id = auth.uid()
  ), base as (
    select e.id, e.published,
           (e.opens_at is null or e.opens_at <= now())
           and (e.closes_at is null or e.closes_at > now()) as open_now,
           public.has_exam_subscription(e.id) as allowed
    from public.exams e
    join me on me.grade = e.grade
    where e.published = true and me.grade is not null
  )
  select jsonb_build_object(
    'total', count(*),
    'available', count(*) filter (where open_now and allowed),
    'locked', count(*) filter (where not allowed)
  ) from base;
$$;
grant execute on function public.my_grade_exams_overview() to authenticated;
