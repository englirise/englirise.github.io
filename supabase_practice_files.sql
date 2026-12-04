-- Englirise: (11) unit practice RPC, (12) private storage bucket for lesson files.
-- Apply in the Supabase SQL editor in the same step the matching frontend is published.
-- No anon access anywhere. Exam question bank is NOT used for practice (it feeds real exams).

create or replace function public.practice_unit_questions(p_grade text, p_unit integer)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_uid uuid := auth.uid();
  v_admin boolean;
  v_res jsonb;
begin
  if v_uid is null then
    raise exception using errcode = '42501', message = 'auth_required';
  end if;
  v_admin := public.is_admin();
  if not (v_admin or exists (select 1 from public.profiles p where p.id = v_uid and p.grade = p_grade)) then
    raise exception using errcode = '42501', message = 'grade_not_allowed';
  end if;
  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into v_res from (
    select q.id, q.question, q.options, a.correct_index
      from public.lesson_quiz_questions q
      join public.lesson_quiz_answers a on a.question_id = q.id
      join public.lessons l on l.id = q.lesson_id
      join public.courses c on c.id = l.course_id
     where l.published and c.published and l.unit = p_unit and c.grade = p_grade
       and (v_admin or c.requires_code = false
            or exists (select 1 from public.course_access ca where ca.user_id = v_uid and ca.course_id = c.id))
     order by random()
     limit 10
  ) x;
  return v_res;
end;
$function$;
revoke all on function public.practice_unit_questions(text, integer) from public, anon;
grant execute on function public.practice_unit_questions(text, integer) to authenticated;

-- (12) private bucket; files are referenced from lesson_files.url as 'storage:lesson-files/<path>'
insert into storage.buckets (id, name, public) values ('lesson-files', 'lesson-files', false)
on conflict (id) do update set public = false;

drop policy if exists "Admins manage lesson-files objects" on storage.objects;
create policy "Admins manage lesson-files objects"
on storage.objects for all to authenticated
using (bucket_id = 'lesson-files' and public.is_admin())
with check (bucket_id = 'lesson-files' and public.is_admin());

drop policy if exists "Students read accessible lesson-files objects" on storage.objects;
create policy "Students read accessible lesson-files objects"
on storage.objects for select to authenticated
using (
  bucket_id = 'lesson-files'
  and exists (select 1 from public.lesson_files f where f.url = 'storage:lesson-files/' || storage.objects.name)
);
