-- رجوع: نشيل بنك التشخيص ونرجّع الدالة القديمة (أسئلة الامتحانات بس)
drop table if exists public.diagnostic_questions;
create or replace function public.public_unit_quiz(p_grade text, p_unit smallint, p_n integer DEFAULT 10)
returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare out jsonb;
begin
  select coalesce(jsonb_agg(x), '[]'::jsonb) into out from (
    select q.id, q.question, q.options, a.correct_index, q.unit
    from public.exam_questions q
    join public.exams e on e.id = q.exam_id
    join public.exam_answers a on a.question_id = q.id
    where e.published and (p_grade is null or e.grade = p_grade)
      and (p_unit is null or q.unit = p_unit)
      and a.correct_index is not null
    order by random() limit greatest(1, least(coalesce(p_n, 10), 20))
  ) x;
  if out = '[]'::jsonb then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into out from (
      select q.id, q.question, q.options, a.correct_index, q.unit
      from public.exam_questions q
      join public.exams e on e.id = q.exam_id
      join public.exam_answers a on a.question_id = q.id
      where e.published and (p_grade is null or e.grade = p_grade)
        and a.correct_index is not null
      order by random() limit greatest(1, least(coalesce(p_n, 10), 20))
    ) x;
  end if;
  return out;
end $function$;
