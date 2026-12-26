-- أنواع أسئلة إضافية: صح/غلط وأكمل (إجابة قصيرة).
-- إضافي فقط: كل الأسئلة الحالية بتفضل mcq، ومفيش أي صف بيتغير.
alter table public.exam_questions
  add column if not exists qtype text not null default 'mcq';
alter table public.exam_questions drop constraint if exists exam_questions_qtype_check;
alter table public.exam_questions
  add constraint exam_questions_qtype_check check (qtype in ('mcq','tf','short'));

alter table public.lesson_quiz_questions
  add column if not exists qtype text not null default 'mcq';
alter table public.lesson_quiz_questions drop constraint if exists lesson_quiz_questions_qtype_check;
alter table public.lesson_quiz_questions
  add constraint lesson_quiz_questions_qtype_check check (qtype in ('mcq','tf','short'));

-- الإجابة الصح للنوع «أكمل» نص حر. mcq/tf بيفضلوا على correct_index زي ما هما.
alter table public.exam_answers add column if not exists answer_text text;
alter table public.lesson_quiz_answers add column if not exists answer_text text;

-- مطابقة مرنة: تتجاهل حالة الحرف، المسافات الزيادة، والمسافات قبل/بعد،
-- والفواصل الختامية. (مش بتتجاهل الأرقام أو الكلمات نفسها.)
create or replace function public.norm_answer(t text)
returns text language sql immutable as $function$
  select case when t is null then null else
    regexp_replace(
      regexp_replace(lower(trim(t)), '\s+', ' ', 'g'),
      '[[:space:]]*[.,;:!?]+$', '', 'g'
    )
  end;
$function$;

-- تصحيح الامتحان بأنواع مختلطة. نفس قواعد submit_exam بالحرف (نفس محاولة واحدة،
-- نفس النافذة الزمنية، نفس بوابة الشهر) مع فرق واحد: السؤال «أكمل» بيتقارن
-- كنص بمطابقة مرنة بدل ما يكون له اختيار.
create or replace function public.submit_exam_mixed(p_exam_id uuid, p_answers jsonb)
returns table(result_id uuid, score integer, total integer)
language plpgsql security definer set search_path to ''
as $function$
declare
  v_uid uuid:=auth.uid(); v_grade text; v_exam public.exams%rowtype; v_attempt public.exam_attempts%rowtype;
  v_qcount int; v_total int; v_answer_count int; v_valid_count int; v_unique_count int; v_score int; v_result_id uuid;
begin
  if v_uid is null then raise exception using errcode='42501',message='login_required'; end if;
  if p_answers is null or jsonb_typeof(p_answers)<>'array' then raise exception using errcode='22023',message='bad_answers'; end if;
  select * into v_exam from public.exams e where e.id=p_exam_id and e.published for share;
  if not found then raise exception using errcode='P0001',message='exam_not_available'; end if;
  select p.grade::text into v_grade from public.profiles p where p.id=v_uid;
  if v_grade is distinct from v_exam.grade then raise exception using errcode='42501',message='exam_grade_mismatch'; end if;
  if exists(select 1 from public.exam_results r where r.user_id=v_uid and r.exam_id=p_exam_id) then
    raise exception using errcode='P0001',message='already_submitted'; end if;
  select * into v_attempt from public.exam_attempts a where a.user_id=v_uid and a.exam_id=p_exam_id for update;
  if not found then
    if not public.exam_month_access_allowed(p_exam_id) then raise exception using errcode='42501',message='exam_month_access_required'; end if;
    if v_exam.duration_minutes is not null then raise exception using errcode='P0001',message='exam_attempt_required'; end if;
    if (v_exam.opens_at is not null and now()<v_exam.opens_at) or (v_exam.closes_at is not null and now()>=v_exam.closes_at) then
      raise exception using errcode='P0001',message='exam_not_available'; end if;
    insert into public.exam_attempts(user_id,exam_id,started_at,expires_at) values(v_uid,p_exam_id,now(),v_exam.closes_at)
      on conflict(user_id,exam_id) do nothing;
    select * into v_attempt from public.exam_attempts a where a.user_id=v_uid and a.exam_id=p_exam_id for update;
  end if;
  if exists(select 1 from public.exam_results r where r.user_id=v_uid and r.exam_id=p_exam_id) then
    raise exception using errcode='P0001',message='already_submitted'; end if;
  if v_attempt.expires_at is not null and now()>v_attempt.expires_at+interval '30 seconds' then
    raise exception using errcode='P0001',message='exam_attempt_expired'; end if;
  select count(*)::int, coalesce(sum(q.marks),0)::int into v_qcount, v_total from public.exam_questions q where q.exam_id=p_exam_id;
  if v_qcount=0 then raise exception using errcode='P0001',message='exam_has_no_questions'; end if;
  select count(*)::int into v_answer_count from public.exam_questions q
    join public.exam_answers a on a.question_id=q.id where q.exam_id=p_exam_id;
  if v_answer_count<>v_qcount then raise exception using errcode='P0001',message='exam_answer_key_incomplete'; end if;
  select count(q.id)::int, count(distinct q.id)::int into v_valid_count, v_unique_count
    from jsonb_array_elements(p_answers) x(item)
    left join public.exam_questions q on q.id=(x.item->>'question_id')::uuid and q.exam_id=p_exam_id
    where jsonb_typeof(x.item)='object' and x.item?'question_id' and q.id is not null
      and (
        (q.qtype='short' and x.item?'answer_text')
        or (q.qtype<>'short' and x.item?'selected_index'
            and (x.item->>'selected_index')~'^-?[0-9]+$'
            and (x.item->>'selected_index')::int>=-1
            and (x.item->>'selected_index')::int<jsonb_array_length(q.options))
      );
  if jsonb_array_length(p_answers)<>v_qcount or v_valid_count<>v_qcount or v_unique_count<>v_qcount then
    raise exception using errcode='22023',message='answers_missing_duplicate_or_invalid'; end if;
  select coalesce(sum(q.marks) filter (where
      case when q.qtype='short' then public.norm_answer(x.item->>'answer_text') is not null
              and public.norm_answer(x.item->>'answer_text') = public.norm_answer(correct.answer_text)
           else correct.correct_index=(x.item->>'selected_index')::int end
    ),0)::int into v_score
    from jsonb_array_elements(p_answers) x(item)
    join public.exam_questions q on q.id=(x.item->>'question_id')::uuid and q.exam_id=p_exam_id
    join public.exam_answers correct on correct.question_id=q.id;
  insert into public.exam_results(user_id,exam_id,score,total,answers) values(v_uid,p_exam_id,v_score,v_total,p_answers)
    returning id into v_result_id;
  insert into public.exam_attempt_answers(user_id,exam_id,question_id,selected_index,is_correct)
    select v_uid,p_exam_id,q.id,
      case when q.qtype='short' then -1 else (x.item->>'selected_index')::integer end,
      case when q.qtype='short' then (public.norm_answer(x.item->>'answer_text') = public.norm_answer(correct.answer_text))
           else coalesce(correct.correct_index=(x.item->>'selected_index')::integer,false) end
    from jsonb_array_elements(p_answers) x(item)
    join public.exam_questions q on q.id=(x.item->>'question_id')::uuid and q.exam_id=p_exam_id
    join public.exam_answers correct on correct.question_id=q.id;
  return query select v_result_id,v_score,v_total;
end;
$function$;

-- كويز الدرس بأنواع مختلطة: نفس دالة submit_lesson_quiz مع فرع «أكمل».
create or replace function public.submit_lesson_quiz_mixed(p_lesson_id uuid, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path='pg_catalog'
as $function$
declare
  v_user uuid:=auth.uid(); v_admin boolean:=false; v_total integer; v_score integer:=0;
  v_q record; v_raw text; v_choice integer;
begin
  if v_user is null then raise exception using errcode='42501',message='auth_required'; end if;
  v_admin:=public.is_admin();
  if not exists (
    select 1 from public.lessons l join public.courses c on c.id=l.course_id
    where l.id=p_lesson_id and l.published and c.published
      and (v_admin or (public.is_approved()
        and exists(select 1 from public.profiles p where p.id=v_user
          and ((c.requires_code=false and c.grade=p.grade)
            or exists(select 1 from public.course_access ca where ca.user_id=v_user and ca.course_id=c.id)))))
      and (v_admin or not c.monthly_access_enabled or l.is_free or public.has_active_month_access(c.id,l.unit))
  ) then raise exception using errcode='42501',message='lesson_not_available'; end if;
  select count(*) into v_total from public.lesson_quiz_questions q where q.lesson_id=p_lesson_id;
  if v_total=0 then raise exception using errcode='22023',message='no_questions'; end if;
  delete from public.mistake_notebook where user_id=v_user and lesson_id=p_lesson_id;
  for v_q in select q.id,q.question,q.options,a.correct_index,a.answer_text,q.qtype
    from public.lesson_quiz_questions q join public.lesson_quiz_answers a on a.question_id=q.id
    where q.lesson_id=p_lesson_id
  loop
    v_raw:=p_answers->>(v_q.id::text);
    v_choice:=case when v_raw is not null and v_raw~'^[0-9]+$' then v_raw::integer else null end;
    if v_q.qtype='short' then
      if public.norm_answer(v_raw) is not null and public.norm_answer(v_raw)=public.norm_answer(v_q.answer_text) then
        v_score:=v_score+1;
      else
        insert into public.mistake_notebook(user_id,lesson_id,question,options,correct_index,chosen_index)
          values(v_user,p_lesson_id,v_q.question,v_q.options,v_q.correct_index,v_choice);
      end if;
    else
      if v_choice is not null and v_choice=v_q.correct_index then v_score:=v_score+1;
      else insert into public.mistake_notebook(user_id,lesson_id,question,options,correct_index,chosen_index)
        values(v_user,p_lesson_id,v_q.question,v_q.options,v_q.correct_index,v_choice);
      end if;
    end if;
  end loop;
  insert into public.lesson_quiz_results(user_id,lesson_id,score,total,created_at)
    values(v_user,p_lesson_id,v_score,v_total,now())
    on conflict(user_id,lesson_id) do update
      set score=greatest(public.lesson_quiz_results.score,excluded.score),total=excluded.total,created_at=now();
  return jsonb_build_object('score',v_score,'total',v_total);
end;
$function$;
