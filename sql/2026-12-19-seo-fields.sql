-- عنوان ووصف جوجل لكل درس وامتحان، بيتكتبوا من تاب المحتوى/الامتحانات.
alter table public.lessons add column if not exists seo_title text;
alter table public.lessons add column if not exists seo_description text;
alter table public.exams add column if not exists seo_title text;
alter table public.exams add column if not exists seo_description text;

create or replace function public.public_lesson(p_id uuid)
returns jsonb
language sql
security definer
set search_path to 'public'
stable
as $$
  select jsonb_build_object(
    'id', l.id,
    'title', coalesce(nullif(l.seo_title, ''), l.title),
    'summary', nullif(left(coalesce(l.seo_description, l.description, ''), 300), ''),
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
    'title', coalesce(nullif(e.seo_title, ''), e.title),
    'summary', nullif(e.seo_description, ''),
    'grade', e.grade,
    'questions', (select count(*) from public.exam_questions q where q.exam_id = e.id),
    'created_at', e.created_at
  )
  from public.exams e
  where e.id = p_id and e.published
$$;
