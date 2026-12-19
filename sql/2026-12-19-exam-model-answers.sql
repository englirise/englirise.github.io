-- نماذج إجابة الامتحان للطالب: كل أسئلة الامتحان مع الإجابة الصحيحة والشرح،
-- لصاحب المحاولة بس، وبعد ما يكون سلّم. بتغذي زرارين في صفحة النتيجة:
-- «نموذج مختصر» (أرقام + حروف الإجابات) و«نموذج مفصل» (السؤال واختياراته وشرحه).
create or replace function public.get_exam_model_answers(p_exam_id uuid)
returns table(question_position integer, question text, options jsonb,
              selected_index integer, correct_index integer, explanation text)
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception using errcode = '42501', message = 'login_required';
  end if;
  if not exists (
    select 1 from public.exam_results r
     where r.user_id = v_uid and r.exam_id = p_exam_id
  ) then
    return;
  end if;
  return query
    select q."position"::integer, q.question, q.options::jsonb,
           a.selected_index, k.correct_index, e.explanation
      from public.exam_questions q
      left join public.exam_answers k on k.question_id = q.id
      left join public.exam_question_explanations e on e.question_id = q.id
      left join lateral (
        select aa.selected_index
          from public.exam_attempt_answers aa
         where aa.question_id = q.id and aa.user_id = v_uid and aa.exam_id = p_exam_id
         order by aa.created_at desc
         limit 1
      ) a on true
     where q.exam_id = p_exam_id
     order by q."position";
end;
$$;
grant execute on function public.get_exam_model_answers(uuid) to authenticated;
