-- Extend monthly entitlement checks without removing legacy course-wide access.
-- Also protect the grade 12 unit-page learning content when monthly access is enabled.
-- Existing records and the monthly feature flag are not changed by this migration.

create or replace function public.has_active_month_access(p_course_id uuid, p_unit integer)
returns boolean
language sql
stable
set search_path = ''
as $function$
  select auth.uid() is not null
     and p_unit between 1 and 6
     and (
       exists (
         select 1
         from public.student_month_access a
         where a.user_id = auth.uid()
           and a.course_id = p_course_id
           and a.month_no = ((p_unit + 1) / 2)::smallint
           and a.starts_at <= now()
           and a.expires_at > now()
       )
       or exists (
         select 1
         from public.course_access ca
         join public.courses c on c.id = ca.course_id
         where ca.user_id = auth.uid()
           and ca.course_id = p_course_id
           and c.published = true
           and (c.access_days is null
                or ca.granted_at + make_interval(days => c.access_days) > now())
       )
     );
$function$;

revoke all on function public.has_active_month_access(uuid, integer) from public, anon;
grant execute on function public.has_active_month_access(uuid, integer) to authenticated;

alter table public.unit_pages enable row level security;
drop policy if exists "Monthly subscription gate unit pages" on public.unit_pages;
create policy "Monthly subscription gate unit pages"
  on public.unit_pages as restrictive
  for select to anon, authenticated
  using (
    grade <> 'grade12'
    or not exists (
      select 1 from public.courses c
      where c.grade = 'grade12'
        and c.published = true
        and c.monthly_access_enabled = true
    )
    or public.is_admin()
    or exists (
      select 1 from public.courses c
      where c.grade = 'grade12'
        and c.published = true
        and c.monthly_access_enabled = true
        and public.has_active_month_access(c.id, unit::integer)
    )
  );

create or replace function public.public_unit(p_grade text, p_unit smallint)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  with access_state as (
    select (
      p_grade <> 'grade12'
      or not exists (
        select 1 from public.courses c
        where c.grade = 'grade12' and c.published and c.monthly_access_enabled
      )
      or public.is_admin()
      or exists (
        select 1 from public.courses c
        where c.grade = 'grade12' and c.published and c.monthly_access_enabled
          and public.has_active_month_access(c.id, p_unit::integer)
      )
    ) as allowed
  ),
  info as (
    select
      (select up.title from public.unit_pages up
        where up.grade = p_grade and up.unit = p_unit) as title,
      case when (select allowed from access_state)
        then (select up.learnings from public.unit_pages up
              where up.grade = p_grade and up.unit = p_unit)
        else null
      end as learnings,
      (select count(*)::int from public.lessons l
        join public.courses c on c.id = l.course_id
        where c.grade = p_grade and l.unit = p_unit
          and coalesce(l.published, true)) as lesson_count,
      case when (select allowed from access_state) then
        (select count(*)::int from public.exam_question_bank b
          where b.grade = p_grade and b.unit = p_unit)
        + (select count(*)::int from public.lesson_quiz_questions qq
            join public.lessons l on l.id = qq.lesson_id
            join public.courses c on c.id = l.course_id
            where c.grade = p_grade and l.unit = p_unit)
      else 0 end as question_count
  ),
  s as (
    select q.question, q.options, q.ord from (
      select b.question, b.options, 0 as ord, b.created_at as ts
      from public.exam_question_bank b
      where b.grade = p_grade and b.unit = p_unit
        and (
          p_grade <> 'grade12'
          or not exists (select 1 from public.courses c
            where c.grade = 'grade12' and c.monthly_access_enabled)
          or exists (select 1 from public.courses c
            where c.grade = 'grade12' and public.has_active_month_access(c.id, p_unit::integer))
          or public.is_admin()
        )
      union all
      select qq.question, qq.options, 1 as ord, qq.created_at as ts
      from public.lesson_quiz_questions qq
      join public.lessons l on l.id = qq.lesson_id
      join public.courses c on c.id = l.course_id
      where c.grade = p_grade and l.unit = p_unit
        and (
          p_grade <> 'grade12'
          or not c.monthly_access_enabled
          or l.is_free
          or public.has_active_month_access(c.id, l.unit::integer)
          or public.is_admin()
        )
    ) q order by q.ord, q.ts limit 3
  )
  select jsonb_build_object(
    'grade', p_grade,
    'unit', p_unit,
    'title', (select title from info),
    'learnings', (select learnings from info),
    'lesson_count', (select lesson_count from info),
    'question_count', (select question_count from info),
    'samples', coalesce(
      (select jsonb_agg(jsonb_build_object('question', s.question, 'options', s.options) order by s.ord) from s),
      '[]'::jsonb
    )
  )
  where (select lesson_count from info) > 0
     or exists (select 1 from public.unit_pages up
       where up.grade = p_grade and up.unit = p_unit and up.published);
$function$;

revoke all on function public.public_unit(text, smallint) from public, anon;
grant execute on function public.public_unit(text, smallint) to anon, authenticated;
