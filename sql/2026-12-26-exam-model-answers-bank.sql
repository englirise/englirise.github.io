-- Englirise: نموذج الإجابة يشتغل على امتحانات البنك كمان
-- المشكلة: get_exam_model_answers بتقرا exam_questions، وامتحان البنك مفيهوش صفوف هناك
-- (الورقة بتتسحب لكل طالب في exam_attempt_questions)، فالنتيجة كانت «مفيش أسئلة».
-- الحل: لو الامتحان بنك، النموذج يتقرا من ورقة المحاولة نفسها (نفس مصدر المشغّل).
-- الأمان زي ما هو: لازم يكون للطالب صف في exam_results لنفس الامتحان (يعني سلّم)،
-- ومفيش أي بيانات طالب تاني، والإجابات مش بتظهر قبل التسليم.
-- Rollback: sql/2026-12-19-exam-model-answers.sql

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
  v_exam public.exams%rowtype;
  v_attempt public.exam_attempts%rowtype;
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

  select * into v_exam from public.exams e where e.id = p_exam_id;

  -- امتحان بنك: الورقة اللي الطالب استلمها فعلاً
  if found and coalesce(v_exam.bank_draw_count, 0) >= 1 then
    select * into v_attempt
      from public.exam_attempts a
     where a.user_id = v_uid and a.exam_id = p_exam_id
     order by a.started_at desc
     limit 1;
    if not found then
      return;
    end if;
    return query
      select aq.pos, b.question, b.options::jsonb,
             null::integer, b.correct_index, b.explanation
        from public.exam_attempt_questions aq
        join public.exam_question_bank b on b.id = aq.bank_question_id
       where aq.attempt_id = v_attempt.id
       order by aq.pos;
    return;
  end if;

  -- امتحان عادي: زي الأول بالظبط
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
