-- v266: كل اللي كروت الشهور محتاجاه في نداء واحد.
-- SECURITY INVOKER (الافتراضي): الدالة بتشتغل بصلاحيات اللي بيناديها، فالـRLS
-- شغّال زي ما هو — الطالب بيشوف صفّه هو بس، والزائر مالوش أي صف.
create or replace function public.student_month_board()
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with me as (
    select p.id, p.grade from public.profiles p where p.id = auth.uid()
  ),
  cs as (
    select c.id, c.grade, c.title, c.description, c.position
    from public.courses c join me on c.grade = me.grade
    where c.published
  )
  select jsonb_build_object(
    'grade', (select grade from me),
    'courses', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'grade', grade, 'title', title, 'description', description) order by position)
      from cs), '[]'::jsonb),
    'lessons', coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'course_id', l.course_id, 'unit', l.unit))
      from public.lessons l
      where l.published and l.course_id in (select id from cs)), '[]'::jsonb),
    'done', coalesce((
      select jsonb_agg(lp.lesson_id) from public.lesson_progress lp where lp.user_id = auth.uid()), '[]'::jsonb),
    'months', coalesce((
      select jsonb_agg(jsonb_build_object('course_id', m.course_id, 'month_no', m.month_no,
                                          'is_active', m.expires_at > now()))
      from public.student_month_access m where m.user_id = auth.uid()), '[]'::jsonb),
    'full', coalesce((
      select jsonb_agg(ca.course_id) from public.course_access ca where ca.user_id = auth.uid()), '[]'::jsonb)
  );
$$;

grant execute on function public.student_month_board() to authenticated;
revoke execute on function public.student_month_board() from anon;
notify pgrst, 'reload schema';
