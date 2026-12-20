-- درجة لكل سؤال في الامتحان (افتراضي 1) + تصحيح مرجّح في submit_exam.
-- قبل كده كل الأسئلة كانت بدرجة واحدة والدرجة = عدد الإجابات الصح.
alter table public.exam_questions
  add column if not exists marks smallint not null default 1;

alter table public.exam_questions drop constraint if exists exam_questions_marks_check;
alter table public.exam_questions
  add constraint exam_questions_marks_check check (marks between 1 and 10);

create or replace function public.submit_exam(p_exam_id uuid, p_answers jsonb)
 RETURNS TABLE(result_id uuid, score integer, total integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid:=auth.uid();
  v_grade text;
  v_exam public.exams%rowtype;
  v_attempt public.exam_attempts%rowtype;
  v_qcount int;
  v_total int;
  v_answer_count int;
  v_valid_count int;
  v_unique_count int;
  v_score int;
  v_result_id uuid;
begin
  if v_uid is null then raise exception using errcode='42501',message='login_required'; end if;
  if p_answers is null or jsonb_typeof(p_answers)<>'array' then
    raise exception using errcode='22023',message='bad_answers'; end if;
  select * into v_exam from public.exams e where e.id=p_exam_id and e.published for share;
  if not found then raise exception using errcode='P0001',message='exam_not_available'; end if;
  select p.grade::text into v_grade from public.profiles p where p.id=v_uid;
  if v_grade is distinct from v_exam.grade then raise exception using errcode='42501',message='exam_grade_mismatch'; end if;
  if exists(select 1 from public.exam_results r where r.user_id=v_uid and r.exam_id=p_exam_id) then
    raise exception using errcode='P0001',message='already_submitted'; end if;
  select * into v_attempt from public.exam_attempts a
    where a.user_id=v_uid and a.exam_id=p_exam_id for update;
  if not found then
    if not public.exam_month_access_allowed(p_exam_id) then
      raise exception using errcode='42501',message='exam_month_access_required'; end if;
    if v_exam.duration_minutes is not null then
      raise exception using errcode='P0001',message='exam_attempt_required'; end if;
    if (v_exam.opens_at is not null and now()<v_exam.opens_at)
       or (v_exam.closes_at is not null and now()>=v_exam.closes_at) then
      raise exception using errcode='P0001',message='exam_not_available'; end if;
    insert into public.exam_attempts(user_id,exam_id,started_at,expires_at)
      values(v_uid,p_exam_id,now(),v_exam.closes_at)
      on conflict(user_id,exam_id) do nothing;
    select * into v_attempt from public.exam_attempts a
      where a.user_id=v_uid and a.exam_id=p_exam_id for update;
  end if;
  if exists(select 1 from public.exam_results r where r.user_id=v_uid and r.exam_id=p_exam_id) then
    raise exception using errcode='P0001',message='already_submitted'; end if;
  if v_attempt.expires_at is not null and now()>v_attempt.expires_at+interval '30 seconds' then
    raise exception using errcode='P0001',message='exam_attempt_expired'; end if;
  select count(*)::int, coalesce(sum(q.marks),0)::int into v_qcount, v_total
    from public.exam_questions q where q.exam_id=p_exam_id;
  if v_qcount=0 then raise exception using errcode='P0001',message='exam_has_no_questions'; end if;
  select count(*)::int into v_answer_count from public.exam_questions q
    join public.exam_answers a on a.question_id=q.id where q.exam_id=p_exam_id;
  if v_answer_count<>v_qcount then
    raise exception using errcode='P0001',message='exam_answer_key_incomplete'; end if;
  select count(q.id)::int,count(distinct q.id)::int into v_valid_count,v_unique_count
    from jsonb_array_elements(p_answers) x(item)
    left join public.exam_questions q on q.id=(x.item->>'question_id')::uuid and q.exam_id=p_exam_id
    where jsonb_typeof(x.item)='object' and x.item?'question_id' and x.item?'selected_index'
      and (x.item->>'selected_index')~'^-?[0-9]+$' and q.id is not null
      and (x.item->>'selected_index')::int>=-1
      and (x.item->>'selected_index')::int<jsonb_array_length(q.options);
  if jsonb_array_length(p_answers)<>v_qcount or v_valid_count<>v_qcount or v_unique_count<>v_qcount then
    raise exception using errcode='22023',message='answers_missing_duplicate_or_invalid'; end if;
  select coalesce(sum(q.marks) filter (where correct.correct_index=(x.item->>'selected_index')::int),0)::int
    into v_score
    from jsonb_array_elements(p_answers) x(item)
    join public.exam_questions q on q.id=(x.item->>'question_id')::uuid and q.exam_id=p_exam_id
    join public.exam_answers correct on correct.question_id=q.id;
  insert into public.exam_results(user_id,exam_id,score,total,answers)
    values(v_uid,p_exam_id,v_score,v_total,p_answers) returning id into v_result_id;
  insert into public.exam_attempt_answers(user_id,exam_id,question_id,selected_index,is_correct)
    select v_uid,p_exam_id,q.id,(x.item->>'selected_index')::integer,
      coalesce(correct.correct_index=(x.item->>'selected_index')::integer,false)
    from jsonb_array_elements(p_answers) x(item)
    join public.exam_questions q on q.id=(x.item->>'question_id')::uuid and q.exam_id=p_exam_id
    join public.exam_answers correct on correct.question_id=q.id;
  return query select v_result_id,v_score,v_total;
end;
$function$;
