-- Monthly subscription enforcement foundation for Grade 12.
-- The course flag defaults to false: existing course access remains unchanged
-- until the administrator deliberately enables monthly enforcement.
alter table public.courses
  add column if not exists monthly_access_enabled boolean not null default false;

create or replace function public.has_active_month_access(p_course_id uuid, p_unit integer)
returns boolean
language sql
stable
set search_path = ''
as $function$
  select auth.uid() is not null
     and p_unit between 1 and 6
     and exists (
       select 1 from public.student_month_access a
       where a.user_id = auth.uid()
         and a.course_id = p_course_id
         and a.month_no = ((p_unit + 1) / 2)::smallint
         and a.starts_at <= now()
         and a.expires_at > now()
     );
$function$;
revoke all on function public.has_active_month_access(uuid, integer) from public, anon;
grant execute on function public.has_active_month_access(uuid, integer) to authenticated;

-- Restrictive policies are ANDed with the existing access policies, so legacy
-- same-grade/course-code checks remain in force as well.
drop policy if exists "Monthly subscription gate lessons" on public.lessons;
create policy "Monthly subscription gate lessons" on public.lessons
  as restrictive for select to authenticated
  using (
    not exists (select 1 from public.courses c
      where c.id = lessons.course_id and c.grade = 'grade12' and c.monthly_access_enabled)
    or public.is_admin() or is_free
    or public.has_active_month_access(course_id, unit::integer)
  );

drop policy if exists "Monthly subscription gate lesson files" on public.lesson_files;
create policy "Monthly subscription gate lesson files" on public.lesson_files
  as restrictive for select to authenticated
  using (not exists (
    select 1 from public.lessons l join public.courses c on c.id = l.course_id
    where l.id = lesson_files.lesson_id and c.grade = 'grade12'
      and c.monthly_access_enabled
      and not (public.is_admin() or l.is_free or public.has_active_month_access(l.course_id,l.unit::integer))
  ));

drop policy if exists "Monthly subscription gate quiz questions" on public.lesson_quiz_questions;
create policy "Monthly subscription gate quiz questions" on public.lesson_quiz_questions
  as restrictive for select to authenticated
  using (not exists (
    select 1 from public.lessons l join public.courses c on c.id = l.course_id
    where l.id = lesson_quiz_questions.lesson_id and c.grade = 'grade12'
      and c.monthly_access_enabled
      and not (public.is_admin() or l.is_free or public.has_active_month_access(l.course_id,l.unit::integer))
  ));

drop policy if exists "Monthly subscription gate tips" on public.lesson_tips;
create policy "Monthly subscription gate tips" on public.lesson_tips
  as restrictive for select to authenticated
  using (not exists (
    select 1 from public.lessons l join public.courses c on c.id = l.course_id
    where l.id = lesson_tips.lesson_id and c.grade = 'grade12'
      and c.monthly_access_enabled
      and not (public.is_admin() or l.is_free or public.has_active_month_access(l.course_id,l.unit::integer))
  ));

drop policy if exists "Monthly subscription gate transcripts" on public.lesson_transcripts;
create policy "Monthly subscription gate transcripts" on public.lesson_transcripts
  as restrictive for select to authenticated
  using (not exists (
    select 1 from public.lessons l join public.courses c on c.id = l.course_id
    where l.id = lesson_transcripts.lesson_id and c.grade = 'grade12'
      and c.monthly_access_enabled
      and not (public.is_admin() or l.is_free or public.has_active_month_access(l.course_id,l.unit::integer))
  ));

drop policy if exists "Monthly subscription gate video summaries" on public.video_summaries;
create policy "Monthly subscription gate video summaries" on public.video_summaries
  as restrictive for select to authenticated
  using (not exists (
    select 1 from public.lessons l join public.courses c on c.id = l.course_id
    where l.id = video_summaries.lesson_id and c.grade = 'grade12'
      and c.monthly_access_enabled
      and not (public.is_admin() or l.is_free or public.has_active_month_access(l.course_id,l.unit::integer))
  ));

drop policy if exists "Monthly subscription gate weekly plan" on public.weekly_lesson_plan;
create policy "Monthly subscription gate weekly plan" on public.weekly_lesson_plan
  as restrictive for select to authenticated
  using (not exists (
    select 1 from public.lessons l join public.courses c on c.id = l.course_id
    where l.id = weekly_lesson_plan.lesson_id and c.grade = 'grade12'
      and c.monthly_access_enabled
      and not (public.is_admin() or l.is_free or public.has_active_month_access(l.course_id,l.unit::integer))
  ));

drop policy if exists "Monthly subscription gate progress writes" on public.lesson_progress;
create policy "Monthly subscription gate progress writes" on public.lesson_progress
  as restrictive for insert to authenticated
  with check (not exists (
    select 1 from public.lessons l join public.courses c on c.id = l.course_id
    where l.id = lesson_progress.lesson_id and c.grade = 'grade12'
      and c.monthly_access_enabled
      and not (public.is_admin() or l.is_free or public.has_active_month_access(l.course_id,l.unit::integer))
  ));

drop policy if exists "Monthly subscription gate dictation writes" on public.lesson_dictation_results;
create policy "Monthly subscription gate dictation writes" on public.lesson_dictation_results
  as restrictive for insert to authenticated
  with check (not exists (
    select 1 from public.lessons l join public.courses c on c.id = l.course_id
    where l.id = lesson_dictation_results.lesson_id and c.grade = 'grade12'
      and c.monthly_access_enabled
      and not (public.is_admin() or l.is_free or public.has_active_month_access(l.course_id,l.unit::integer))
  ));

drop policy if exists "Monthly subscription gate student questions" on public.lesson_questions;
create policy "Monthly subscription gate student questions" on public.lesson_questions
  as restrictive for insert to authenticated
  with check (not exists (
    select 1 from public.lessons l join public.courses c on c.id = l.course_id
    where l.id = lesson_questions.lesson_id and c.grade = 'grade12'
      and c.monthly_access_enabled
      and not (public.is_admin() or l.is_free or public.has_active_month_access(l.course_id,l.unit::integer))
  ));

drop policy if exists "Monthly subscription gate vocabulary" on public.vocab_words;
create policy "Monthly subscription gate vocabulary" on public.vocab_words
  as restrictive for select to authenticated
  using (
    grade <> 'grade12'
    or not exists (select 1 from public.courses c
      where c.grade = 'grade12' and c.published and c.monthly_access_enabled)
    or public.is_admin()
    or exists (select 1 from public.courses c
      where c.grade = 'grade12' and c.published and c.monthly_access_enabled
        and public.has_active_month_access(c.id, vocab_words.unit::integer))
  );

-- RPC paths used by the student lesson UI and practice tools enforce the same
-- monthly entitlement server-side. Official exam attempt RPCs remain untouched.
create or replace function public.my_lesson_state(p_lesson uuid)
returns text language plpgsql stable security definer set search_path='public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_req boolean; v_course uuid; v_pos integer; v_unit integer; v_free boolean;
  v_monthly boolean; v_prev uuid; v_ok boolean;
begin
  if v_uid is null then return 'locked'; end if;
  if exists (select 1 from public.admins a where a.user_id=v_uid) then return 'open'; end if;
  select l.requires_quiz_pass,l.course_id,l.position,l.unit,l.is_free,c.monthly_access_enabled
    into v_req,v_course,v_pos,v_unit,v_free,v_monthly
    from public.lessons l join public.courses c on c.id=l.course_id
    where l.id=p_lesson and l.published and c.published;
  if v_req is null then return 'locked'; end if;
  if v_monthly and not coalesce(v_free,false)
     and not public.has_active_month_access(v_course,v_unit) then return 'locked'; end if;
  if v_req is false then return 'open'; end if;
  if exists (select 1 from public.lesson_unlocks u where u.lesson_id=p_lesson and u.user_id=v_uid) then return 'open'; end if;
  select l.id into v_prev from public.lessons l
    where l.course_id=v_course and l.position<v_pos order by l.position desc limit 1;
  if v_prev is null then return 'open'; end if;
  select exists (select 1 from public.lesson_quiz_results r
    where r.lesson_id=v_prev and r.user_id=v_uid and r.total>0
      and (r.score*100.0/r.total)>=public.lesson_pass_percent()) into v_ok;
  return case when v_ok then 'open' else 'locked' end;
end;
$function$;

create or replace function public.eg_quiz_check(p_questions uuid[],p_answers jsonb)
returns table(question_id uuid,chosen integer,correct_index integer)
language plpgsql stable security definer set search_path='pg_catalog'
as $function$
declare v_uid uuid:=auth.uid(); v_admin boolean; v_found integer;
begin
  if v_uid is null then raise exception using errcode='42501',message='auth_required'; end if;
  v_admin:=public.is_admin();
  if not (v_admin or public.is_approved()) then raise exception using errcode='42501',message='not_approved'; end if;
  if p_questions is null or cardinality(p_questions)<1 or cardinality(p_questions)>50 then
    raise exception using errcode='22023',message='invalid_question_count'; end if;
  if (select count(distinct x) from unnest(p_questions) as x)<>cardinality(p_questions) then
    raise exception using errcode='22023',message='duplicate_questions'; end if;
  if p_answers is null or jsonb_typeof(p_answers)<>'object' then
    raise exception using errcode='22023',message='invalid_answers'; end if;
  select count(distinct q.id)::integer into v_found
  from public.lesson_quiz_questions q
  join public.lesson_quiz_answers a on a.question_id=q.id
  join public.lessons l on l.id=q.lesson_id
  join public.courses c on c.id=l.course_id
  where q.id=any(p_questions) and l.published and c.published
    and (v_admin or (
      exists(select 1 from public.profiles p where p.id=v_uid and p.grade=c.grade)
      and (c.requires_code=false or exists(select 1 from public.course_access ca where ca.user_id=v_uid and ca.course_id=c.id))
      and (not c.monthly_access_enabled or l.is_free or public.has_active_month_access(c.id,l.unit))
    ));
  if v_found<>cardinality(p_questions) then
    raise exception using errcode='42501',message='question_access_denied'; end if;
  return query select q.id,
    case when (p_answers->>q.id::text)~'^[0-9]{1,3}$'
      and (p_answers->>q.id::text)::integer<jsonb_array_length(q.options)
      then (p_answers->>q.id::text)::integer else null end,
    a.correct_index
  from public.lesson_quiz_questions q join public.lesson_quiz_answers a on a.question_id=q.id
  where q.id=any(p_questions) order by q.position;
end;
$function$;

create or replace function public.practice_unit_questions(p_grade text,p_unit integer)
returns jsonb language plpgsql security definer set search_path='pg_catalog'
as $function$
declare v_uid uuid:=auth.uid(); v_admin boolean; v_res jsonb;
begin
  if v_uid is null then raise exception using errcode='42501',message='auth_required'; end if;
  v_admin:=public.is_admin();
  if not (v_admin or public.is_approved()) then raise exception using errcode='42501',message='not_approved'; end if;
  if not (v_admin or exists(select 1 from public.profiles p where p.id=v_uid and p.grade=p_grade)) then
    raise exception using errcode='42501',message='grade_not_allowed'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'question',x.question,'options',x.options)),'[]'::jsonb)
    into v_res
  from (
    select q.id,q.question,q.options from public.lesson_quiz_questions q
    join public.lesson_quiz_answers a on a.question_id=q.id
    join public.lessons l on l.id=q.lesson_id
    join public.courses c on c.id=l.course_id
    where l.published and c.published and l.unit=p_unit and c.grade=p_grade
      and (v_admin or not c.monthly_access_enabled
        or public.has_active_month_access(c.id,l.unit) or l.is_free)
    order by random() limit 10
  ) x;
  return v_res;
end;
$function$;

create or replace function public.check_daily_question(p_question_id uuid,p_choice integer)
returns boolean language plpgsql security definer set search_path='pg_catalog'
as $function$
declare v_correct integer;
begin
  if auth.uid() is null then raise exception using errcode='42501',message='auth_required'; end if;
  select a.correct_index into v_correct
  from public.lesson_quiz_answers a
  join public.lesson_quiz_questions q on q.id=a.question_id
  join public.lessons l on l.id=q.lesson_id
  join public.courses c on c.id=l.course_id
  where a.question_id=p_question_id and l.published and c.published
    and (public.is_admin() or not c.monthly_access_enabled
      or l.is_free or public.has_active_month_access(c.id,l.unit));
  if v_correct is null then return null; end if;
  return p_choice is not null and p_choice=v_correct;
end;
$function$;

create or replace function public.submit_lesson_quiz(p_lesson_id uuid,p_answers jsonb)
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
      and (v_admin or (
        public.is_approved()
        and exists(select 1 from public.profiles p where p.id=v_user
          and ((c.requires_code=false and c.grade=p.grade)
            or exists(select 1 from public.course_access ca where ca.user_id=v_user and ca.course_id=c.id)))
      ))
      and (v_admin or not c.monthly_access_enabled or l.is_free
        or public.has_active_month_access(c.id,l.unit))
  ) then raise exception using errcode='42501',message='lesson_not_available'; end if;
  select count(*) into v_total from public.lesson_quiz_questions q where q.lesson_id=p_lesson_id;
  if v_total=0 then raise exception using errcode='22023',message='no_questions'; end if;
  delete from public.mistake_notebook where user_id=v_user and lesson_id=p_lesson_id;
  for v_q in select q.id,q.question,q.options,a.correct_index
    from public.lesson_quiz_questions q join public.lesson_quiz_answers a on a.question_id=q.id
    where q.lesson_id=p_lesson_id
  loop
    v_raw:=p_answers->>(v_q.id::text);
    v_choice:=case when v_raw is not null and v_raw~'^[0-9]+$' then v_raw::integer else null end;
    if v_choice is not null and v_choice=v_q.correct_index then v_score:=v_score+1;
    else insert into public.mistake_notebook(user_id,lesson_id,question,options,correct_index,chosen_index)
      values(v_user,p_lesson_id,v_q.question,v_q.options,v_q.correct_index,v_choice);
    end if;
  end loop;
  insert into public.lesson_quiz_results(user_id,lesson_id,score,total,created_at)
    values(v_user,p_lesson_id,v_score,v_total,now())
    on conflict(user_id,lesson_id) do update
      set score=greatest(public.lesson_quiz_results.score,excluded.score),
          total=excluded.total,created_at=now();
  return jsonb_build_object('score',v_score,'total',v_total);
end;
$function$;
