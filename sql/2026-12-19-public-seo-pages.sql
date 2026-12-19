-- صفحات عامة لكل درس وامتحان (لجوجل): بيانات مختصرة يقدر أي حد يقراها،
-- بدون أي محتوى مدفوع. الصفحة نفسها بتقرا من الدالتين دول.
create or replace function public.public_lesson(p_id uuid)
returns jsonb
language sql
security definer
set search_path to 'public'
stable
as $$
  select jsonb_build_object(
    'id', l.id,
    'title', l.title,
    'summary', nullif(left(coalesce(l.description, ''), 300), ''),
    'course_title', c.title,
    'grade', c.grade,
    'is_free', coalesce(l.is_free, false),
    'created_at', l.created_at
  )
  from public.lessons l
  join public.courses c on c.id = l.course_id
  where l.id = p_id and l.published and c.published
$$;

create or replace function public.public_exam(p_id uuid)
returns jsonb
language sql
security definer
set search_path to 'public'
stable
as $$
  select jsonb_build_object(
    'id', e.id,
    'title', e.title,
    'grade', e.grade,
    'questions', (select count(*) from public.exam_questions q where q.exam_id = e.id),
    'created_at', e.created_at
  )
  from public.exams e
  where e.id = p_id and e.published
$$;

create or replace function public.public_content_ids()
returns jsonb
language sql
security definer
set search_path to 'public'
stable
as $$
  select jsonb_build_object(
    'lessons', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'created_at', l.created_at) order by l.created_at desc)
                         from public.lessons l join public.courses c on c.id = l.course_id
                         where l.published and c.published), '[]'::jsonb),
    'exams', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'created_at', e.created_at) order by e.created_at desc)
                       from public.exams e where e.published), '[]'::jsonb)
  )
$$;

grant execute on function public.public_lesson(uuid) to anon, authenticated;
grant execute on function public.public_exam(uuid) to anon, authenticated;
grant execute on function public.public_content_ids() to anon, authenticated;
