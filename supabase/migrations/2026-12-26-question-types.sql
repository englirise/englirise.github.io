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

-- استيراد أسئلة الامتحان بأنواعها (mcq / tf / short) من لوحة المدرسة.
-- نفس قواعد admin_import_exam_questions: أدمن بس، امتحان مسودة بس، 1..100 سؤال،
-- وكل السطور بتترفض لو سطر واحد فيه مشكلة.
create or replace function public.admin_import_exam_questions_v2(p_exam_id uuid, p_questions jsonb, p_save_to_bank boolean default false)
returns integer language plpgsql security definer set search_path to 'pg_catalog'
as $function$
declare
  v_grade text; v_published boolean; v_item jsonb; v_qtype text; v_question text; v_options jsonb;
  v_correct integer; v_answer text; v_explanation text; v_unit integer; v_difficulty text;
  v_position integer; v_qid uuid; v_inserted integer := 0; v_i integer := 0;
begin
  if auth.uid() is null or not public.is_admin() then raise exception using errcode='42501', message='admin_only'; end if;
  if p_exam_id is null then raise exception using errcode='22023', message='exam_id_required'; end if;
  if p_questions is null or jsonb_typeof(p_questions) is distinct from 'array' then
    raise exception using errcode='22023', message='import_must_be_an_array'; end if;
  if jsonb_array_length(p_questions) < 1 or jsonb_array_length(p_questions) > 100 then
    raise exception using errcode='22023', message='import_must_contain_1_to_100_questions'; end if;
  select e.grade, e.published into v_grade, v_published from public.exams e where e.id = p_exam_id for update;
  if not found then raise exception using errcode='23503', message='exam_not_found'; end if;
  if v_published then raise exception using errcode='55000', message='exam_must_be_unpublished_before_import'; end if;

  for v_item in select * from jsonb_array_elements(p_questions) loop
    v_i := v_i + 1;
    v_qtype := coalesce(nullif(v_item->>'qtype',''), 'mcq');
    if v_qtype not in ('mcq','tf','short') then
      raise exception using errcode='22023', message='bad_question_type_at_'||v_i; end if;
    v_question := btrim(coalesce(v_item->>'question',''));
    if v_question = '' then raise exception using errcode='22023', message='empty_question_at_'||v_i; end if;
    v_explanation := nullif(btrim(coalesce(v_item->>'explanation','')), '');
    v_unit := nullif(v_item->>'unit','')::integer;
    v_difficulty := nullif(btrim(coalesce(v_item->>'difficulty','')), '');

    if v_qtype = 'short' then
      v_answer := btrim(coalesce(v_item->>'answer_text',''));
      if v_answer = '' then raise exception using errcode='22023', message='short_answer_required_at_'||v_i; end if;
      v_options := '[]'::jsonb;
      v_correct := 0;   -- مكان محجوز: التصحيح للنوع ده بالنص
    elsif v_qtype = 'tf' then
      v_options := coalesce(nullif(v_item->'options','null'::jsonb), '["صح","غلط"]'::jsonb);
      if jsonb_array_length(v_options) <> 2 then raise exception using errcode='22023', message='tf_needs_two_options_at_'||v_i; end if;
      v_correct := coalesce((v_item->>'correct_index')::integer, 0);
      if v_correct not in (0,1) then raise exception using errcode='22023', message='tf_correct_index_0_or_1_at_'||v_i; end if;
      v_answer := null;
    else
      v_options := coalesce(v_item->'options','[]'::jsonb);
      if jsonb_typeof(v_options) <> 'array' or jsonb_array_length(v_options) < 2 then
        raise exception using errcode='22023', message='mcq_needs_two_options_at_'||v_i; end if;
      v_correct := coalesce((v_item->>'correct_index')::integer, -1);
      if v_correct < 0 or v_correct >= jsonb_array_length(v_options) then
        raise exception using errcode='22023', message='mcq_correct_index_out_of_range_at_'||v_i; end if;
      v_answer := null;
    end if;

    select coalesce(max(position),0) + 1 into v_position from public.exam_questions where exam_id = p_exam_id;
    insert into public.exam_questions (exam_id, position, question, options, unit, difficulty, marks, qtype)
      values (p_exam_id, v_position, v_question, v_options, v_unit, v_difficulty, 1, v_qtype)
      returning id into v_qid;
    insert into public.exam_answers (question_id, correct_index, answer_text) values (v_qid, v_correct, v_answer);
    if v_explanation is not null then
      insert into public.exam_question_explanations (question_id, explanation) values (v_qid, v_explanation)
        on conflict (question_id) do update set explanation = excluded.explanation, updated_at = now();
    end if;
    /* بنك الأسئلة لسه بيفهم mcq بس (مالوش عمود نوع)، فبنحفظ فيه أسئلة الاختيار بس. */
    if p_save_to_bank and v_qtype = 'mcq' then
      insert into public.exam_question_bank (grade, unit, difficulty, question, options, correct_index, explanation)
        values (v_grade, v_unit, v_difficulty, v_question, v_options, v_correct, v_explanation);
    end if;
    v_inserted := v_inserted + 1;
  end loop;
  return v_inserted;
end;
$function$;
