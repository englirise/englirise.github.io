-- Englirise: student exam review (wrong questions, correct answer, optional explanation).
-- How to run: Supabase > SQL Editor > New query > paste this whole file > Run.
-- Safe to run twice. It adds one table and two functions. It does not touch
-- submit_exam, exam_answers, exam_questions, exam_results or any existing data.
-- Needs supabase_exam_attempt_answers.sql to have been run first (already done).

-- Explanations live in their own table so students cannot read them before submitting.
create table if not exists public.exam_question_explanations (
  question_id uuid primary key references public.exam_questions(id) on delete cascade,
  explanation text not null check (char_length(btrim(explanation)) between 1 and 1000),
  updated_at timestamptz not null default now()
);
alter table public.exam_question_explanations enable row level security;
drop policy if exists "Admins manage explanations" on public.exam_question_explanations;
create policy "Admins manage explanations"
on public.exam_question_explanations for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- Admin: set or clear (empty text) the explanation of one question.
create or replace function public.admin_set_question_explanation(p_question_id uuid, p_explanation text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'admin_only';
  end if;
  if p_explanation is null or char_length(btrim(p_explanation)) = 0 then
    delete from public.exam_question_explanations where question_id = p_question_id;
  else
    if char_length(btrim(p_explanation)) > 1000 then
      raise exception using errcode = '22023', message = 'explanation_too_long';
    end if;
    insert into public.exam_question_explanations (question_id, explanation)
    values (p_question_id, btrim(p_explanation))
    on conflict (question_id) do update
      set explanation = excluded.explanation, updated_at = now();
  end if;
end;
$function$;
revoke all on function public.admin_set_question_explanation(uuid, text) from public, anon;
grant execute on function public.admin_set_question_explanation(uuid, text) to authenticated;

-- Student: review of the attempt just submitted. Rules:
--  * only the calling student's own latest attempt of this exam,
--  * only if it was submitted in the last 10 minutes,
--  * only the questions answered wrong (right ones and all other keys stay hidden).
create or replace function public.get_exam_review(p_exam_id uuid)
returns table (
  question_id uuid,
  question_position integer,
  question text,
  options jsonb,
  selected_index integer,
  correct_index integer,
  explanation text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_result_at timestamptz;
begin
  if v_uid is null then
    raise exception using errcode = '42501', message = 'login_required';
  end if;
  select max(r.created_at) into v_result_at
    from public.exam_results r
   where r.user_id = v_uid and r.exam_id = p_exam_id
     and r.created_at > now() - interval '10 minutes';
  if v_result_at is null then
    return;
  end if;
  return query
    select q.id, q."position"::integer, q.question, q.options::jsonb,
           a.selected_index, k.correct_index, e.explanation
      from public.exam_attempt_answers a
      join public.exam_questions q on q.id = a.question_id and q.exam_id = p_exam_id
      left join public.exam_answers k on k.question_id = q.id
      left join public.exam_question_explanations e on e.question_id = q.id
     where a.user_id = v_uid and a.exam_id = p_exam_id
       and a.created_at >= v_result_at
       and a.is_correct = false
     order by q."position";
end;
$function$;
revoke all on function public.get_exam_review(uuid) from public, anon;
grant execute on function public.get_exam_review(uuid) to authenticated;
