-- Preserve authorized staff access when monthly course enforcement is enabled.
create or replace function public.has_active_month_access(p_course_id uuid, p_unit integer)
returns boolean
language sql
stable
set search_path = ''
as $function$
  select auth.uid() is not null
     and (
       public.can_area('lessons', 'grade12')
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

create or replace function public.exam_month_access_allowed(p_exam_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select auth.uid() is not null
     and (
       public.can_area('exams', 'grade12')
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
