-- Englirise: each student can submit each exam only once (enforced in the database).
-- How to run: Supabase > SQL Editor > New query > paste this whole file > Run.
-- Safe to run twice. Live check before writing this: exam_results had 1 row, no repeated
-- (student, exam) pairs, so the unique index below can be created without deleting anything.
-- Changes: 1 unique index, submit_exam replaced (same code + one "already submitted" check),
-- 1 new admin-only function to allow a retry. No existing rows are changed.

-- 1) Hard rule: one result per student per exam. Even a double click or a hand-made call cannot add a second one.
create unique index if not exists exam_results_one_attempt_idx
  on public.exam_results (user_id, exam_id);

-- 2) submit_exam: identical to the live version, plus a clear message when the exam was already submitted.
create or replace function public.submit_exam(p_exam_id uuid, p_answers jsonb)
returns table(result_id uuid, score integer, total integer)
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid;
  v_grade text;
  v_total int;
  v_answer_count int;
  v_valid_count int;
  v_unique_count int;
  v_score int;
  v_result_id uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'يجب تسجيل الدخول قبل تسليم الامتحان.';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' then
    raise exception 'صيغة الإجابات غير صحيحة.';
  end if;
  if not exists (
    select 1 from public.exams e where e.id = p_exam_id and e.published = true
  ) then
    raise exception 'الامتحان غير موجود أو غير منشور.';
  end if;
  select p.grade::text into v_grade from public.profiles p where p.id = v_user_id;
  if v_grade is null or not exists (
    select 1 from public.exams e where e.id = p_exam_id and e.grade = v_grade and e.published = true
  ) then
    raise exception 'الامتحان غير متاح للصف المسجل في حسابك.';
  end if;
  -- New: one attempt only.
  if exists (
    select 1 from public.exam_results r where r.user_id = v_user_id and r.exam_id = p_exam_id
  ) then
    raise exception using errcode = 'P0001', message = 'already_submitted';
  end if;
  select count(*)::int into v_total from public.exam_questions q where q.exam_id = p_exam_id;
  if v_total = 0 then
    raise exception 'الامتحان لا يحتوي على أسئلة.';
  end if;
  select count(*)::int into v_answer_count
    from public.exam_questions q
    join public.exam_answers a on a.question_id = q.id
   where q.exam_id = p_exam_id;
  if v_answer_count <> v_total then
    raise exception 'بعض أسئلة الامتحان لا تحتوي على إجابة صحيحة محددة.';
  end if;
  select count(q.id)::int, count(distinct q.id)::int
    into v_valid_count, v_unique_count
    from jsonb_array_elements(p_answers) as item(value)
    left join public.exam_questions q
      on q.id = (item.value->>'question_id')::uuid and q.exam_id = p_exam_id
   where jsonb_typeof(item.value) = 'object'
     and item.value ? 'question_id'
     and item.value ? 'selected_index'
     and (item.value->>'selected_index') ~ '^[0-9]+$'
     and q.id is not null
     and (item.value->>'selected_index')::int < jsonb_array_length(q.options);
  if jsonb_array_length(p_answers) <> v_total or v_valid_count <> v_total or v_unique_count <> v_total then
    raise exception 'الإجابات ناقصة أو تحتوي على سؤال مكرر أو اختيار غير صالح.';
  end if;
  select count(*) filter (
    where correct.correct_index = (item.value->>'selected_index')::int
  )::int into v_score
    from jsonb_array_elements(p_answers) as item(value)
    join public.exam_questions q
      on q.id = (item.value->>'question_id')::uuid and q.exam_id = p_exam_id
    join public.exam_answers correct on correct.question_id = q.id;
  insert into public.exam_results (user_id, exam_id, score, total, answers)
  values (v_user_id, p_exam_id, v_score, v_total, p_answers)
  returning id into v_result_id;
  return query select v_result_id, v_score, v_total;
end;
$function$;

-- 3) Admin only: let one student retry one exam (deletes that one result and its logged answers).
create or replace function public.admin_allow_exam_retry(p_result_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_user uuid;
  v_exam uuid;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'admin_only';
  end if;
  select user_id, exam_id into v_user, v_exam from public.exam_results where id = p_result_id;
  if v_user is null then
    return;
  end if;
  delete from public.exam_attempt_answers where user_id = v_user and exam_id = v_exam;
  delete from public.exam_results where id = p_result_id;
end;
$function$;
revoke all on function public.admin_allow_exam_retry(uuid) from public, anon;
grant execute on function public.admin_allow_exam_retry(uuid) to authenticated;
