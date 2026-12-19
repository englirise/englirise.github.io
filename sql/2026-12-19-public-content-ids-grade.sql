-- نضيف الصف لبيانات المحتوى المنشور عشان صفحات الدروس/الامتحانات تقترح محتوى نفس الصف.
create or replace function public.public_content_ids()
returns jsonb
language sql
security definer
set search_path to 'public'
stable
as $$
  select jsonb_build_object(
    'lessons', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'grade', c.grade, 'created_at', l.created_at) order by l.created_at desc)
                         from public.lessons l join public.courses c on c.id = l.course_id
                         where l.published and c.published), '[]'::jsonb),
    'exams', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'grade', e.grade, 'created_at', e.created_at) order by e.created_at desc)
                       from public.exams e where e.published), '[]'::jsonb)
  )
$$;
grant execute on function public.public_content_ids() to anon, authenticated;
