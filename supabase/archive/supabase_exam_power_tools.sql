-- Englirise exam power tools. Additive migration against the live exam-management schema.
-- Existing exams/results/answer keys remain intact. Question keys stay admin-only.

alter table public.exams
  add column if not exists shuffle_questions boolean not null default true,
  add column if not exists shuffle_options boolean not null default true;

create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  started_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, exam_id),
  check (expires_at is null or expires_at >= started_at)
);
create index if not exists exam_attempts_exam_started_idx on public.exam_attempts (exam_id, started_at desc);
create index if not exists exam_attempt_answers_student_exam_idx on public.exam_attempt_answers (user_id, exam_id, created_at desc);

alter table public.exam_attempts enable row level security;
revoke all on public.exam_attempts from public, anon;
grant select on public.exam_attempts to authenticated;
drop policy if exists "Admins manage exam attempts" on public.exam_attempts;
create policy "Admins manage exam attempts" on public.exam_attempts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Students read own exam attempts" on public.exam_attempts;
create policy "Students read own exam attempts" on public.exam_attempts for select to authenticated
  using (user_id = auth.uid());

-- Students may see metadata for upcoming exams in their own grade, not questions.
drop policy if exists "Students read upcoming grade exams" on public.exams;
create policy "Students read upcoming grade exams" on public.exams for select to authenticated
  using (published and grade = (select p.grade::text from public.profiles p where p.id=auth.uid())
    and opens_at is not null and opens_at > now() and (closes_at is null or closes_at > now()));

create or replace function public.start_exam_attempt(p_exam_id uuid)
returns table(attempt_id uuid, started_at timestamptz, expires_at timestamptz, duration_minutes integer, shuffle_questions boolean, shuffle_options boolean)
language plpgsql security definer set search_path = pg_catalog
as $function$
declare
  v_uid uuid := auth.uid();
  v_exam public.exams%rowtype;
  v_attempt public.exam_attempts%rowtype;
  v_grade text;
  v_started timestamptz;
  v_expiry timestamptz;
begin
  if v_uid is null then raise exception using errcode='42501', message='login_required'; end if;
  select * into v_exam from public.exams e where e.id=p_exam_id and e.published for share;
  if not found then raise exception using errcode='P0001', message='exam_not_available'; end if;
  select p.grade::text into v_grade from public.profiles p where p.id=v_uid;
  if v_grade is distinct from v_exam.grade then raise exception using errcode='42501', message='exam_grade_mismatch'; end if;
  if exists(select 1 from public.exam_results r where r.user_id=v_uid and r.exam_id=p_exam_id) then
    raise exception using errcode='P0001', message='already_submitted';
  end if;
  select * into v_attempt from public.exam_attempts a where a.user_id=v_uid and a.exam_id=p_exam_id;
  if found then
    if v_attempt.expires_at is not null and now()>v_attempt.expires_at+interval '30 seconds' then
      raise exception using errcode='P0001', message='exam_attempt_expired';
    end if;
    return query select v_attempt.id,v_attempt.started_at,v_attempt.expires_at,v_exam.duration_minutes,v_exam.shuffle_questions,v_exam.shuffle_options;
    return;
  end if;
  if (v_exam.opens_at is not null and now()<v_exam.opens_at) or (v_exam.closes_at is not null and now()>=v_exam.closes_at) then
    raise exception using errcode='P0001', message='exam_not_available';
  end if;
  v_started:=now();
  v_expiry:=case
    when v_exam.duration_minutes is not null and v_exam.closes_at is not null then least(v_started+make_interval(mins=>v_exam.duration_minutes),v_exam.closes_at)
    when v_exam.duration_minutes is not null then v_started+make_interval(mins=>v_exam.duration_minutes)
    else v_exam.closes_at end;
  insert into public.exam_attempts(user_id,exam_id,started_at,expires_at) values(v_uid,p_exam_id,v_started,v_expiry)
    on conflict(user_id,exam_id) do nothing;
  select * into v_attempt from public.exam_attempts a where a.user_id=v_uid and a.exam_id=p_exam_id;
  if v_attempt.expires_at is not null and now()>v_attempt.expires_at+interval '30 seconds' then
    raise exception using errcode='P0001', message='exam_attempt_expired';
  end if;
  return query select v_attempt.id,v_attempt.started_at,v_attempt.expires_at,v_exam.duration_minutes,v_exam.shuffle_questions,v_exam.shuffle_options;
end;
$function$;
revoke all on function public.start_exam_attempt(uuid) from public,anon;
grant execute on function public.start_exam_attempt(uuid) to authenticated;

-- Replace student question access: untimed exams preserve compatibility; timed exams need an active server attempt.
drop policy if exists "Students read available exam questions" on public.exam_questions;
create policy "Students read available exam questions" on public.exam_questions for select to authenticated using (
  exists(select 1 from public.exams e where e.id=exam_questions.exam_id and e.published
    and e.grade=(select p.grade::text from public.profiles p where p.id=auth.uid())
    and (e.opens_at is null or e.opens_at<=now())
    and (e.closes_at is null or now()<e.closes_at or exists(
      select 1 from public.exam_attempts a where a.user_id=auth.uid() and a.exam_id=e.id
        and a.started_at<e.closes_at and now()<=coalesce(a.expires_at,e.closes_at)+interval '30 seconds'))
    and (e.duration_minutes is null or exists(
      select 1 from public.exam_attempts a where a.user_id=auth.uid() and a.exam_id=e.id
        and (a.expires_at is null or now()<=a.expires_at+interval '30 seconds')))
  ));

-- Harden SECURITY DEFINER submissions and write per-question analytics in the same transaction.
create or replace function public.submit_exam(p_exam_id uuid,p_answers jsonb)
returns table(result_id uuid,score integer,total integer)
language plpgsql security definer set search_path=''
as $function$
declare
  v_uid uuid:=auth.uid(); v_grade text; v_exam public.exams%rowtype; v_attempt public.exam_attempts%rowtype;
  v_total int; v_answer_count int; v_valid_count int; v_unique_count int; v_score int; v_result_id uuid;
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
    if v_exam.duration_minutes is not null then raise exception using errcode='P0001',message='exam_attempt_required'; end if;
    if (v_exam.opens_at is not null and now()<v_exam.opens_at) or (v_exam.closes_at is not null and now()>=v_exam.closes_at) then
      raise exception using errcode='P0001',message='exam_not_available'; end if;
    insert into public.exam_attempts(user_id,exam_id,started_at,expires_at) values(v_uid,p_exam_id,now(),v_exam.closes_at)
      on conflict(user_id,exam_id) do nothing;
    select * into v_attempt from public.exam_attempts a where a.user_id=v_uid and a.exam_id=p_exam_id for update;
  end if;
  -- Recheck after locking the attempt row so concurrent submissions cannot create duplicate results.
  if exists(select 1 from public.exam_results r where r.user_id=v_uid and r.exam_id=p_exam_id) then
    raise exception using errcode='P0001',message='already_submitted'; end if;
  if v_attempt.expires_at is not null and now()>v_attempt.expires_at+interval '30 seconds' then
    raise exception using errcode='P0001',message='exam_attempt_expired'; end if;
  select count(*)::int into v_total from public.exam_questions q where q.exam_id=p_exam_id;
  if v_total=0 then raise exception using errcode='P0001',message='exam_has_no_questions'; end if;
  select count(*)::int into v_answer_count from public.exam_questions q join public.exam_answers a on a.question_id=q.id where q.exam_id=p_exam_id;
  if v_answer_count<>v_total then raise exception using errcode='P0001',message='exam_answer_key_incomplete'; end if;
  select count(q.id)::int,count(distinct q.id)::int into v_valid_count,v_unique_count
    from jsonb_array_elements(p_answers) x(item)
    left join public.exam_questions q on q.id=(x.item->>'question_id')::uuid and q.exam_id=p_exam_id
   where jsonb_typeof(x.item)='object' and x.item?'question_id' and x.item?'selected_index'
     and (x.item->>'selected_index')~'^-?[0-9]+$' and q.id is not null
     and (x.item->>'selected_index')::int>=-1 and (x.item->>'selected_index')::int<jsonb_array_length(q.options);
  if jsonb_array_length(p_answers)<>v_total or v_valid_count<>v_total or v_unique_count<>v_total then
    raise exception using errcode='22023',message='answers_missing_duplicate_or_invalid'; end if;
  select count(*) filter(where correct.correct_index=(x.item->>'selected_index')::int)::int into v_score
    from jsonb_array_elements(p_answers) x(item)
    join public.exam_questions q on q.id=(x.item->>'question_id')::uuid and q.exam_id=p_exam_id
    join public.exam_answers correct on correct.question_id=q.id;
  insert into public.exam_results(user_id,exam_id,score,total,answers) values(v_uid,p_exam_id,v_score,v_total,p_answers) returning id into v_result_id;
  insert into public.exam_attempt_answers(user_id,exam_id,question_id,selected_index,is_correct)
    select v_uid,p_exam_id,q.id,(x.item->>'selected_index')::integer,
      coalesce(correct.correct_index=(x.item->>'selected_index')::integer,false)
    from jsonb_array_elements(p_answers) x(item)
    join public.exam_questions q on q.id=(x.item->>'question_id')::uuid and q.exam_id=p_exam_id
    join public.exam_answers correct on correct.question_id=q.id;
  return query select v_result_id,v_score,v_total;
end;
$function$;
revoke all on function public.submit_exam(uuid,jsonb) from public,anon;
grant execute on function public.submit_exam(uuid,jsonb) to authenticated;

-- Keep the existing window trigger, but permit the server-recorded active attempt through the close/deadline grace.
create or replace function public.enforce_exam_window_before_result()
returns trigger language plpgsql security definer set search_path=pg_catalog
as $function$
declare v_grade text; v_published boolean; v_opens timestamptz; v_closes timestamptz; v_student_grade text; v_attempt public.exam_attempts%rowtype;
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  if new.user_id is distinct from auth.uid() then raise exception using errcode='42501',message='exam_attempt_user_mismatch'; end if;
  select e.grade,e.published,e.opens_at,e.closes_at into v_grade,v_published,v_opens,v_closes from public.exams e where e.id=new.exam_id;
  if not found or not v_published or (v_opens is not null and now()<v_opens) then raise exception using errcode='P0001',message='exam_not_available'; end if;
  select p.grade::text into v_student_grade from public.profiles p where p.id=auth.uid();
  if v_student_grade is distinct from v_grade then raise exception using errcode='42501',message='exam_grade_mismatch'; end if;
  select * into v_attempt from public.exam_attempts a where a.user_id=new.user_id and a.exam_id=new.exam_id;
  if v_closes is not null and now()>v_closes+interval '30 seconds'
     and (not found or v_attempt.started_at>=v_closes or now()>coalesce(v_attempt.expires_at,v_closes)+interval '30 seconds') then
    raise exception using errcode='P0001',message='exam_not_available'; end if;
  if found and v_attempt.expires_at is not null and now()>v_attempt.expires_at+interval '30 seconds' then
    raise exception using errcode='P0001',message='exam_attempt_expired'; end if;
  return new;
end;
$function$;
revoke all on function public.enforce_exam_window_before_result() from public,anon,authenticated;

-- Student-only analytics: recent score history, unit accuracy and missed-question frequency.
create or replace function public.student_exam_analytics()
returns jsonb language plpgsql security definer set search_path=pg_catalog
as $function$
declare v_uid uuid:=auth.uid(); v_data jsonb;
begin
  if v_uid is null then raise exception using errcode='42501',message='login_required'; end if;
  select jsonb_build_object(
    'history',coalesce((select jsonb_agg(jsonb_build_object('title',x.title,'score',x.score,'total',x.total,'percent',x.percent,'created_at',x.created_at) order by x.created_at desc)
      from (select e.title,r.score,r.total,round(100.0*r.score/nullif(r.total,0),1) percent,r.created_at from public.exam_results r join public.exams e on e.id=r.exam_id where r.user_id=v_uid order by r.created_at desc limit 12)x),'[]'::jsonb),
    'units',coalesce((select jsonb_agg(jsonb_build_object('unit',u.unit,'attempted',u.attempted,'correct',u.correct,'percent',u.percent) order by u.unit)
      from (select coalesce(q.unit,0) unit,count(*)::int attempted,count(*) filter(where a.is_correct)::int correct,round(100.0*count(*) filter(where a.is_correct)/nullif(count(*),0),1) percent
        from public.exam_attempt_answers a join public.exam_questions q on q.id=a.question_id where a.user_id=v_uid group by coalesce(q.unit,0))u),'[]'::jsonb),
    'missed_questions',coalesce((select jsonb_agg(jsonb_build_object('question',m.question,'unit',m.unit,'wrong_count',m.wrong_count) order by m.wrong_count desc,m.question)
      from (select q.question,coalesce(q.unit,0) unit,count(*)::int wrong_count from public.exam_attempt_answers a join public.exam_questions q on q.id=a.question_id
        where a.user_id=v_uid and not a.is_correct group by q.id,q.question,q.unit order by count(*) desc,q.question limit 5)m),'[]'::jsonb)
  ) into v_data;
  return v_data;
end;
$function$;
revoke all on function public.student_exam_analytics() from public,anon;
grant execute on function public.student_exam_analytics() to authenticated;
