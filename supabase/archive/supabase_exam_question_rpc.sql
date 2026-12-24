-- Englirise: atomically save an exam question and its correct-answer key.
-- Apply this once in Supabase SQL Editor before deploying the matching portal.js.
-- The question and answer key are inserted in one database transaction: either both
-- are saved, or both are rolled back if any validation or insert fails.

create or replace function public.admin_save_exam_question(
  p_exam_id uuid,
  p_position integer,
  p_question text,
  p_options jsonb,
  p_correct_index integer
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_exam_published boolean;
  v_question_id uuid;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'admin_only';
  end if;

  if p_exam_id is null then
    raise exception using errcode = '22023', message = 'exam_id_required';
  end if;
  if p_position is null or p_position < 0 then
    raise exception using errcode = '22023', message = 'position_must_be_nonnegative';
  end if;
  if p_question is null or char_length(btrim(p_question)) = 0 or char_length(btrim(p_question)) > 1200 then
    raise exception using errcode = '22023', message = 'question_must_be_1_to_1200_characters';
  end if;
  if p_options is null or jsonb_typeof(p_options) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'options_must_be_an_array';
  end if;
  if jsonb_array_length(p_options) < 2 or jsonb_array_length(p_options) > 8 then
    raise exception using errcode = '22023', message = 'options_must_contain_2_to_8_items';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_options) as item(value)
    where jsonb_typeof(value) is distinct from 'string'
       or char_length(btrim(value #>> '{}')) < 1
       or char_length(btrim(value #>> '{}')) > 300
  ) then
    raise exception using errcode = '22023', message = 'each_option_must_be_1_to_300_characters';
  end if;
  if p_correct_index is null or p_correct_index < 0 or p_correct_index >= jsonb_array_length(p_options) then
    raise exception using errcode = '22023', message = 'correct_index_out_of_range';
  end if;

  select e.published
    into v_exam_published
    from public.exams as e
   where e.id = p_exam_id
   for update;

  if not found then
    raise exception using errcode = '23503', message = 'exam_not_found';
  end if;
  if v_exam_published then
    raise exception using errcode = '55000', message = 'exam_must_be_unpublished_before_editing';
  end if;

  insert into public.exam_questions (exam_id, position, question, options)
  values (p_exam_id, p_position, btrim(p_question), p_options)
  returning id into v_question_id;

  insert into public.exam_answers (question_id, correct_index)
  values (v_question_id, p_correct_index);

  return v_question_id;
end;
$function$;

revoke all on function public.admin_save_exam_question(uuid, integer, text, jsonb, integer) from public, anon;
grant execute on function public.admin_save_exam_question(uuid, integer, text, jsonb, integer) to authenticated;
