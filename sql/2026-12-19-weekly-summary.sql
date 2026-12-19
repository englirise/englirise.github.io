-- ملخص الأسبوع لكريم: أرقام كل الصفوف في مكان واحد.
-- الدالة للأدمن بس (is_admin) وبترجّع jsonb جاهز للعرض.
create or replace function public.weekly_summary(p_days int default 7)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_from timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days,7), 90)));
  v jsonb;
begin
  if not public.is_admin() then raise exception 'الأدمن بس'; end if;

  select jsonb_build_object(
    'from', v_from,
    'days', greatest(1, least(coalesce(p_days,7), 90)),
    'students_total', (select count(*) from public.profiles where grade in ('grade10','grade11','grade12')),
    'active_students', (
      select count(distinct u) from (
        select lp.user_id as u from public.lesson_progress lp where lp.completed_at >= v_from
        union
        select er.user_id from public.exam_results er where er.created_at >= v_from
      ) s
    ),
    'lessons_done', (select count(*) from public.lesson_progress where completed_at >= v_from),
    'exams_taken', (select count(*) from public.exam_results where created_at >= v_from),
    'exams_avg_pct', coalesce((select round(avg(case when total > 0 then score::numeric * 100 / total else 0 end), 1) from public.exam_results where created_at >= v_from), 0),
    'by_grade', coalesce((
      select jsonb_agg(row_to_json(g) order by g.grade)
      from (
        select p.grade,
               count(distinct p.id) as students,
               (select count(*) from public.lesson_progress lp join public.profiles pp on pp.id = lp.user_id where pp.grade = p.grade and lp.completed_at >= v_from) as lessons_done,
               (select count(*) from public.exam_results er join public.profiles pp on pp.id = er.user_id where pp.grade = p.grade and er.created_at >= v_from) as exams_taken,
               (select count(distinct lp.user_id) from public.lesson_progress lp join public.profiles pp on pp.id = lp.user_id where pp.grade = p.grade and lp.completed_at >= v_from) as active
        from public.profiles p
        where p.grade in ('grade10','grade11','grade12')
        group by p.grade
      ) g
    ), '[]'::jsonb),
    'absent', coalesce((
      select jsonb_agg(row_to_json(a) order by a.last_seen nulls first)
      from (
        select p.id, p.full_name, p.grade,
               greatest(
                 (select max(completed_at) from public.lesson_progress lp where lp.user_id = p.id),
                 (select max(created_at) from public.exam_results er where er.user_id = p.id)
               ) as last_seen
        from public.profiles p
        where p.grade in ('grade10','grade11','grade12')
      ) a
      where a.last_seen is null or a.last_seen < v_from
    ), '[]'::jsonb),
    'untouched_lessons', coalesce((
      select jsonb_agg(row_to_json(t) order by t.created_at desc)
      from (
        select l.id, l.title, c.grade, l.created_at
        from public.lessons l
        join public.courses c on c.id = l.course_id
        where l.published
          and not exists (select 1 from public.lesson_progress lp where lp.lesson_id = l.id)
        limit 15
      ) t
    ), '[]'::jsonb)
  ) into v;

  return v;
end $$;

grant execute on function public.weekly_summary(int) to authenticated;
