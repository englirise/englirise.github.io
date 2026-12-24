-- Rollback for supabase_assistant_permissions.sql
-- Removes the assistant areas, the audit log, the per-area policies, and puts the
-- previous homework-grading functions back exactly as they were in supabase_assistant.sql.
-- Safe to run more than once.

-- 1) triggers
do $$
declare t text;
  tables text[] := array[
    'courses','lessons','weekly_lesson_plan','course_codes',
    'exams','exam_questions','exam_answers','exam_question_bank','exam_results',
    'assignments','assignment_submissions','writing_submissions',
    'profiles','lesson_progress','parent_contacts'
  ];
begin
  foreach t in array tables loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists audit_row_trg on public.%I', t);
    end if;
  end loop;
end $$;

-- 2) per-area policies
do $$
declare spec record; pol text;
begin
  for spec in
    select * from (values
      ('lessons','courses'),('lessons','lessons'),('lessons','weekly_lesson_plan'),('lessons','course_codes'),
      ('lessons','course_groups'),('lessons','practice_files'),('lessons','live_sessions'),
      ('exams','exams'),('exams','exam_questions'),('exams','exam_answers'),('exams','exam_question_bank'),('exams','exam_results'),
      ('homework','assignments'),('homework','assignment_submissions'),('homework','writing_submissions'),
      ('students','parent_contacts'),('students','profiles'),('students','lesson_progress'),
      ('reports','profiles'),('reports','lesson_progress'),('reports','exam_results'),('reports','assignment_submissions'),
      ('reports','writing_submissions'),('reports','suggestions'),('reports','lesson_ratings'),('reports','parent_contacts')
    ) as v(area, tbl)
  loop
    if to_regclass('public.' || spec.tbl) is not null then
      pol := 'Assistant ' || spec.area || ' access to ' || spec.tbl;
      execute format('drop policy if exists %I on public.%I', pol, spec.tbl);
    end if;
  end loop;
end $$;

-- 3) functions
drop function if exists public.audit_recent(integer);
drop function if exists public.assistant_submissions(integer, integer);
drop function if exists public.set_assistant_area(uuid, text, boolean);
drop function if exists public.list_assistants();
drop function if exists public.audit_row();
drop function if exists public.my_permissions();
drop function if exists public.am_staff();
drop function if exists public.has_area(text);

-- 4) tables
drop table if exists public.audit_log;
drop table if exists public.assistant_areas;

-- 5) put the previous grading functions back (identical to supabase_assistant.sql)
create or replace function public.assistant_submissions()
returns table (id uuid, assignment_title text, first_name text, answer_text text, has_file boolean, score numeric, feedback text, submitted_at timestamptz)
language plpgsql security definer stable set search_path = public as $$
begin
  if not public.am_assistant() then raise exception 'not allowed'; end if;
  return query
    select s.id, a.title::text, split_part(coalesce(p.full_name, ''), ' ', 1), s.answer_text::text,
           (s.storage_path is not null), s.score::numeric, s.feedback::text, s.submitted_at
    from public.assignment_submissions s
    join public.assignments a on a.id = s.assignment_id
    left join public.profiles p on p.id = s.user_id
    order by s.graded_at is not null, s.submitted_at desc
    limit 100;
end $$;
revoke all on function public.assistant_submissions() from public, anon;
grant execute on function public.assistant_submissions() to authenticated;

create or replace function public.assistant_grade(p_id uuid, p_score numeric, p_feedback text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.am_assistant() then raise exception 'not allowed'; end if;
  if p_score is null or p_score < 0 or p_score > 1000 then raise exception 'bad score'; end if;
  update public.assignment_submissions
     set score = p_score, feedback = nullif(left(btrim(coalesce(p_feedback, '')), 2000), ''), graded_at = now()
   where id = p_id;
end $$;
revoke all on function public.assistant_grade(uuid, numeric, text) from public, anon;
grant execute on function public.assistant_grade(uuid, numeric, text) to authenticated;
