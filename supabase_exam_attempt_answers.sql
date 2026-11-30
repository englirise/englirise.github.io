-- Englirise: save which questions students answered wrong (for the teacher dashboard).
-- How to run: Supabase > SQL Editor > New query > paste this whole file > Run.
-- Safe to run twice. It only adds a new table and a new function.
-- It does not touch submit_exam, exam_results, or any existing data.

create table if not exists public.exam_attempt_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  exam_id uuid not null,
  question_id uuid not null,
  selected_index integer not null,
  is_correct boolean not null,
  created_at timestamptz not null default now()
);

create index if not exists exam_attempt_answers_question_idx
  on public.exam_attempt_answers (question_id);
create index if not exists exam_attempt_answers_exam_idx
  on public.exam_attempt_answers (exam_id);

alter table public.exam_attempt_answers enable row level security;

-- Only admins can read. Nobody inserts directly; the function below does it.
drop policy if exists "Admins read attempt answers" on public.exam_attempt_answers;
create policy "Admins read attempt answers"
on public.exam_attempt_answers for select to authenticated
using (public.is_admin());

-- Called by the student page right after submit_exam succeeds.
-- Correctness is computed here from exam_answers, never trusted from the browser.
-- It only accepts a call if the student has a saved result for this exam in the
-- last 5 minutes that has no logged answers yet (so no duplicates or fake logs).
create or replace function public.record_exam_answers(p_exam_id uuid, p_answers jsonb)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_uid uuid := auth.uid();
  v_result_at timestamptz;
  v_count integer;
begin
  if v_uid is null then
    raise exception using errcode = '42501', message = 'login_required';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) is distinct from 'array'
     or jsonb_array_length(p_answers) > 200 then
    raise exception using errcode = '22023', message = 'bad_answers';
  end if;

  select max(r.created_at) into v_result_at
    from public.exam_results r
   where r.user_id = v_uid and r.exam_id = p_exam_id
     and r.created_at > now() - interval '5 minutes';
  if v_result_at is null then
    return 0;
  end if;
  if exists (
    select 1 from public.exam_attempt_answers a
     where a.user_id = v_uid and a.exam_id = p_exam_id and a.created_at >= v_result_at
  ) then
    return 0;
  end if;

  insert into public.exam_attempt_answers (user_id, exam_id, question_id, selected_index, is_correct)
  select v_uid, p_exam_id, q.id, (x.item ->> 'selected_index')::integer,
         coalesce(k.correct_index = (x.item ->> 'selected_index')::integer, false)
    from jsonb_array_elements(p_answers) as x(item)
    join public.exam_questions q
      on q.id = (x.item ->> 'question_id')::uuid and q.exam_id = p_exam_id
    left join public.exam_answers k on k.question_id = q.id;

  get diagnostics v_count = row_count;
  return v_count;
end;
$function$;

revoke all on function public.record_exam_answers(uuid, jsonb) from public, anon;
grant execute on function public.record_exam_answers(uuid, jsonb) to authenticated;
