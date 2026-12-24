-- Englirise: advanced features migration (placement test, voice recordings,
-- assignments, mistake notebook, smart vocab review, daily challenge,
-- class leaderboard, timed exams with analysis, live sessions + booking).
-- Run once in Supabase SQL Editor (paste this whole file > Run). Safe to run twice.
-- All new tables have RLS: students see only their own rows, admin sees all.
-- No existing row is changed; exams/exam_questions/profiles only gain nullable columns.

-- ============================================================
-- 0) Small column additions
-- ============================================================
alter table public.exams
  add column if not exists duration_minutes integer check (duration_minutes is null or duration_minutes between 1 and 600);

alter table public.exam_questions
  add column if not exists category text check (category is null or category in ('grammar', 'reading', 'vocab', 'general'));

alter table public.profiles
  add column if not exists show_on_class_board boolean not null default false;

-- ============================================================
-- 1) Placement test: questions readable by students, keys admin-only,
--    grading server-side. Result recommends a starting grade.
-- ============================================================
create table if not exists public.placement_questions (
  id uuid primary key default gen_random_uuid(),
  position integer not null default 0,
  question text not null check (char_length(btrim(question)) between 1 and 1200),
  options jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.placement_questions enable row level security;
revoke all on public.placement_questions from anon;
grant select, insert, update, delete on public.placement_questions to authenticated;

drop policy if exists "Students read placement questions" on public.placement_questions;
create policy "Students read placement questions"
on public.placement_questions for select to authenticated
using (true);

drop policy if exists "Admins manage placement questions" on public.placement_questions;
create policy "Admins manage placement questions"
on public.placement_questions for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create table if not exists public.placement_answers (
  question_id uuid primary key references public.placement_questions(id) on delete cascade,
  correct_index integer not null check (correct_index >= 0)
);

alter table public.placement_answers enable row level security;
revoke all on public.placement_answers from anon;
grant select, insert, update, delete on public.placement_answers to authenticated;

drop policy if exists "Admins manage placement answers" on public.placement_answers;
create policy "Admins manage placement answers"
on public.placement_answers for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create table if not exists public.placement_results (
  user_id uuid primary key references auth.users(id) on delete cascade,
  score integer not null check (score >= 0),
  total integer not null check (total > 0),
  recommended_grade text not null check (recommended_grade in ('grade10', 'grade11', 'grade12')),
  created_at timestamptz not null default now()
);

alter table public.placement_results enable row level security;
revoke all on public.placement_results from anon;
grant select, insert, update, delete on public.placement_results to authenticated;

drop policy if exists "Users read own placement result" on public.placement_results;
create policy "Users read own placement result"
on public.placement_results for select to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Admins manage placement results" on public.placement_results;
create policy "Admins manage placement results"
on public.placement_results for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create or replace function public.submit_placement_test(p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user uuid := auth.uid();
  v_total integer;
  v_score integer := 0;
  v_q record;
  v_raw text;
  v_grade text;
begin
  if v_user is null then
    raise exception using errcode = '42501', message = 'auth_required';
  end if;

  select count(*) into v_total from public.placement_questions;
  if v_total = 0 then
    raise exception using errcode = '22023', message = 'no_questions';
  end if;

  for v_q in
    select q.id, a.correct_index
      from public.placement_questions q
      join public.placement_answers a on a.question_id = q.id
  loop
    v_raw := p_answers ->> (v_q.id::text);
    if v_raw is not null and v_raw ~ '^[0-9]+$' and v_raw::integer = v_q.correct_index then
      v_score := v_score + 1;
    end if;
  end loop;

  if v_score * 100 < v_total * 40 then
    v_grade := 'grade10';
  elsif v_score * 100 < v_total * 70 then
    v_grade := 'grade11';
  else
    v_grade := 'grade12';
  end if;

  insert into public.placement_results (user_id, score, total, recommended_grade, created_at)
  values (v_user, v_score, v_total, v_grade, now())
  on conflict (user_id) do update
    set score = excluded.score,
        total = excluded.total,
        recommended_grade = excluded.recommended_grade,
        created_at = now();

  return jsonb_build_object('score', v_score, 'total', v_total, 'recommended_grade', v_grade);
end;
$function$;

revoke all on function public.submit_placement_test(jsonb) from public, anon;
grant execute on function public.submit_placement_test(jsonb) to authenticated;

create or replace function public.admin_save_placement_question(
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
  v_question_id uuid;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'admin_only';
  end if;
  if p_question is null or char_length(btrim(p_question)) = 0 or char_length(btrim(p_question)) > 1200 then
    raise exception using errcode = '22023', message = 'question_must_be_1_to_1200_characters';
  end if;
  if p_options is null or jsonb_typeof(p_options) is distinct from 'array'
     or jsonb_array_length(p_options) < 2 or jsonb_array_length(p_options) > 8 then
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

  insert into public.placement_questions (position, question, options)
  values (coalesce(p_position, 0), btrim(p_question), p_options)
  returning id into v_question_id;

  insert into public.placement_answers (question_id, correct_index)
  values (v_question_id, p_correct_index);

  return v_question_id;
end;
$function$;

revoke all on function public.admin_save_placement_question(integer, text, jsonb, integer) from public, anon;
grant execute on function public.admin_save_placement_question(integer, text, jsonb, integer) to authenticated;

-- ============================================================
-- 2) Voice recordings: student records pronunciation on a lesson;
--    admin listens and writes an evaluation. Audio lives in a private
--    storage bucket; each student reaches only their own folder.
-- ============================================================
create table if not exists public.voice_recordings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete set null,
  storage_path text not null check (char_length(storage_path) between 1 and 500),
  feedback text check (feedback is null or char_length(btrim(feedback)) between 1 and 2000),
  feedback_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists voice_recordings_user_idx on public.voice_recordings (user_id, created_at);

alter table public.voice_recordings enable row level security;
revoke all on public.voice_recordings from anon;
grant select, insert, update, delete on public.voice_recordings to authenticated;

drop policy if exists "Students read own recordings" on public.voice_recordings;
create policy "Students read own recordings"
on public.voice_recordings for select to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Students add own recordings" on public.voice_recordings;
create policy "Students add own recordings"
on public.voice_recordings for insert to authenticated
with check (user_id = auth.uid() and feedback is null and feedback_at is null);

drop policy if exists "Admins manage recordings" on public.voice_recordings;
create policy "Admins manage recordings"
on public.voice_recordings for all to authenticated
using (public.is_admin())
with check (public.is_admin());

insert into storage.buckets (id, name, public)
values ('voice-recordings', 'voice-recordings', false)
on conflict (id) do nothing;

drop policy if exists "Students upload own voice folder" on storage.objects;
create policy "Students upload own voice folder"
on storage.objects for insert to authenticated
with check (bucket_id = 'voice-recordings' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Students read own voice folder" on storage.objects;
create policy "Students read own voice folder"
on storage.objects for select to authenticated
using (bucket_id = 'voice-recordings' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

drop policy if exists "Students delete own voice files" on storage.objects;
create policy "Students delete own voice files"
on storage.objects for delete to authenticated
using (bucket_id = 'voice-recordings' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ============================================================
-- 3) Assignments with due dates: student submits text and/or a file;
--    admin grades with a score and feedback.
-- ============================================================
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  grade text not null check (grade in ('grade10', 'grade11', 'grade12')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text check (description is null or char_length(btrim(description)) <= 4000),
  due_at timestamptz,
  published boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.assignments enable row level security;
revoke all on public.assignments from anon;
grant select, insert, update, delete on public.assignments to authenticated;

drop policy if exists "Students read published assignments" on public.assignments;
create policy "Students read published assignments"
on public.assignments for select to authenticated
using (
  (published = true and grade = (select p.grade from public.profiles p where p.id = auth.uid()))
  or public.is_admin()
);

drop policy if exists "Admins manage assignments" on public.assignments;
create policy "Admins manage assignments"
on public.assignments for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create table if not exists public.assignment_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  answer_text text check (answer_text is null or char_length(btrim(answer_text)) <= 8000),
  storage_path text check (storage_path is null or char_length(storage_path) <= 500),
  score integer check (score is null or score between 0 and 100),
  feedback text check (feedback is null or char_length(btrim(feedback)) <= 2000),
  submitted_at timestamptz not null default now(),
  graded_at timestamptz,
  unique (assignment_id, user_id)
);

alter table public.assignment_submissions enable row level security;
revoke all on public.assignment_submissions from anon;
grant select, insert, update, delete on public.assignment_submissions to authenticated;

drop policy if exists "Students read own submissions" on public.assignment_submissions;
create policy "Students read own submissions"
on public.assignment_submissions for select to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Students submit own work" on public.assignment_submissions;
create policy "Students submit own work"
on public.assignment_submissions for insert to authenticated
with check (user_id = auth.uid() and score is null and feedback is null and graded_at is null);

drop policy if exists "Students update ungraded submission" on public.assignment_submissions;
create policy "Students update ungraded submission"
on public.assignment_submissions for update to authenticated
using (user_id = auth.uid() and graded_at is null)
with check (user_id = auth.uid() and score is null and feedback is null and graded_at is null);

drop policy if exists "Admins manage submissions" on public.assignment_submissions;
create policy "Admins manage submissions"
on public.assignment_submissions for all to authenticated
using (public.is_admin())
with check (public.is_admin());

insert into storage.buckets (id, name, public)
values ('assignment-submissions', 'assignment-submissions', false)
on conflict (id) do nothing;

drop policy if exists "Students upload own submission folder" on storage.objects;
create policy "Students upload own submission folder"
on storage.objects for insert to authenticated
with check (bucket_id = 'assignment-submissions' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Students read own submission folder" on storage.objects;
create policy "Students read own submission folder"
on storage.objects for select to authenticated
using (bucket_id = 'assignment-submissions' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

drop policy if exists "Students update own submission files" on storage.objects;
create policy "Students update own submission files"
on storage.objects for update to authenticated
using (bucket_id = 'assignment-submissions' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================
-- 4) Mistake notebook: submit_lesson_quiz v2 records each wrong answer
--    (question snapshot + correct key + the student's choice). Rows for a
--    lesson are replaced on every attempt, so the notebook always shows
--    the latest standing. Students read their own and mark reviewed.
-- ============================================================
create table if not exists public.mistake_notebook (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete cascade,
  question text not null,
  options jsonb not null,
  correct_index integer not null,
  chosen_index integer,
  reviewed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists mistake_notebook_user_idx on public.mistake_notebook (user_id, reviewed, created_at);

alter table public.mistake_notebook enable row level security;
revoke all on public.mistake_notebook from anon;
grant select, update, delete on public.mistake_notebook to authenticated;

drop policy if exists "Students read own mistakes" on public.mistake_notebook;
create policy "Students read own mistakes"
on public.mistake_notebook for select to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Students mark mistakes reviewed" on public.mistake_notebook;
create policy "Students mark mistakes reviewed"
on public.mistake_notebook for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "Admins manage mistakes" on public.mistake_notebook;
create policy "Admins manage mistakes"
on public.mistake_notebook for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create or replace function public.submit_lesson_quiz(p_lesson_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user uuid := auth.uid();
  v_total integer;
  v_score integer := 0;
  v_q record;
  v_raw text;
  v_choice integer;
begin
  if v_user is null then
    raise exception using errcode = '42501', message = 'auth_required';
  end if;

  if not exists (
    select 1
    from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = p_lesson_id
      and l.published = true
      and c.published = true
  ) then
    raise exception using errcode = '42501', message = 'lesson_not_available';
  end if;

  select count(*) into v_total
    from public.lesson_quiz_questions q
   where q.lesson_id = p_lesson_id;

  if v_total = 0 then
    raise exception using errcode = '22023', message = 'no_questions';
  end if;

  delete from public.mistake_notebook
   where user_id = v_user and lesson_id = p_lesson_id;

  for v_q in
    select q.id, q.question, q.options, a.correct_index
      from public.lesson_quiz_questions q
      join public.lesson_quiz_answers a on a.question_id = q.id
     where q.lesson_id = p_lesson_id
  loop
    v_raw := p_answers ->> (v_q.id::text);
    v_choice := case when v_raw is not null and v_raw ~ '^[0-9]+$' then v_raw::integer else null end;
    if v_choice is not null and v_choice = v_q.correct_index then
      v_score := v_score + 1;
    else
      insert into public.mistake_notebook (user_id, lesson_id, question, options, correct_index, chosen_index)
      values (v_user, p_lesson_id, v_q.question, v_q.options, v_q.correct_index, v_choice);
    end if;
  end loop;

  insert into public.lesson_quiz_results (user_id, lesson_id, score, total, created_at)
  values (v_user, p_lesson_id, v_score, v_total, now())
  on conflict (user_id, lesson_id)
  do update set
    score = greatest(public.lesson_quiz_results.score, excluded.score),
    total = excluded.total,
    created_at = now();

  return jsonb_build_object('score', v_score, 'total', v_total);
end;
$function$;

revoke all on function public.submit_lesson_quiz(uuid, jsonb) from public, anon;
grant execute on function public.submit_lesson_quiz(uuid, jsonb) to authenticated;

-- ============================================================
-- 5) Smart vocab review: per-word progress with spaced repetition.
--    Students manage only their own rows.
-- ============================================================
create table if not exists public.vocab_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  word_id uuid not null references public.vocab_words(id) on delete cascade,
  right_count integer not null default 0 check (right_count >= 0),
  wrong_count integer not null default 0 check (wrong_count >= 0),
  streak integer not null default 0 check (streak >= 0),
  next_due date not null default current_date,
  updated_at timestamptz not null default now(),
  primary key (user_id, word_id)
);

alter table public.vocab_progress enable row level security;
revoke all on public.vocab_progress from anon;
grant select, insert, update, delete on public.vocab_progress to authenticated;

drop policy if exists "Students manage own vocab progress" on public.vocab_progress;
create policy "Students manage own vocab progress"
on public.vocab_progress for all to authenticated
using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid() or public.is_admin());

-- ============================================================
-- 6) Daily challenge: one row per student per day. The word/question pick
--    is deterministic client-side; the MCQ is graded server-side.
-- ============================================================
create table if not exists public.daily_challenge_results (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  correct boolean not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.daily_challenge_results enable row level security;
revoke all on public.daily_challenge_results from anon;
grant select, insert, update, delete on public.daily_challenge_results to authenticated;

drop policy if exists "Students manage own challenge results" on public.daily_challenge_results;
create policy "Students manage own challenge results"
on public.daily_challenge_results for all to authenticated
using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid() or public.is_admin());

create or replace function public.check_daily_question(p_question_id uuid, p_choice integer)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_correct integer;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'auth_required';
  end if;
  select a.correct_index into v_correct
    from public.lesson_quiz_answers a
    join public.lesson_quiz_questions q on q.id = a.question_id
    join public.lessons l on l.id = q.lesson_id
    join public.courses c on c.id = l.course_id
   where a.question_id = p_question_id
     and l.published = true
     and c.published = true;
  if v_correct is null then
    return null;
  end if;
  return p_choice is not null and p_choice = v_correct;
end;
$function$;

revoke all on function public.check_daily_question(uuid, integer) from public, anon;
grant execute on function public.check_daily_question(uuid, integer) to authenticated;

-- ============================================================
-- 7) Class leaderboard (opt-in): shows first name + activity count of
--    same-grade students who turned it on. Nothing else is exposed.
-- ============================================================
create or replace function public.set_class_board_optin(p_on boolean)
returns void
language plpgsql
security definer
set search_path = pg_catalog
as $function$
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'auth_required';
  end if;
  update public.profiles
     set show_on_class_board = coalesce(p_on, false)
   where id = auth.uid();
end;
$function$;

revoke all on function public.set_class_board_optin(boolean) from public, anon;
grant execute on function public.set_class_board_optin(boolean) to authenticated;

create or replace function public.class_leaderboard()
returns table (first_name text, activity integer)
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user uuid := auth.uid();
  v_grade text;
begin
  if v_user is null then
    raise exception using errcode = '42501', message = 'auth_required';
  end if;
  select p.grade into v_grade from public.profiles p where p.id = v_user;
  if v_grade is null then
    return;
  end if;
  return query
    select split_part(coalesce(nullif(btrim(p.full_name), ''), 'طالب'), ' ', 1) as first_name,
           (
             (select count(*) from public.lesson_progress lp where lp.user_id = p.id)
             + (select count(*) from public.exam_results er where er.user_id = p.id)
           )::integer as activity
      from public.profiles p
     where p.grade = v_grade
       and p.show_on_class_board = true
     order by activity desc, first_name
     limit 20;
end;
$function$;

revoke all on function public.class_leaderboard() from public, anon;
grant execute on function public.class_leaderboard() to authenticated;

-- ============================================================
-- 8) Timed exam analysis: per-category breakdown (grammar/reading/
--    vocab) of the caller's latest attempt, same 10-minute window and
--    own-attempt rules as get_exam_review.
-- ============================================================
create or replace function public.get_exam_analysis(p_exam_id uuid)
returns table (category text, correct integer, total integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_result_at timestamptz;
begin
  if v_uid is null then
    raise exception using errcode = '42501', message = 'login_required';
  end if;
  select max(r.created_at) into v_result_at
    from public.exam_results r
   where r.user_id = v_uid and r.exam_id = p_exam_id
     and r.created_at > now() - interval '10 minutes';
  if v_result_at is null then
    return;
  end if;
  return query
    select coalesce(q.category, 'general')::text as category,
           count(*) filter (where a.is_correct)::integer as correct,
           count(*)::integer as total
      from public.exam_attempt_answers a
      join public.exam_questions q on q.id = a.question_id and q.exam_id = p_exam_id
     where a.user_id = v_uid and a.exam_id = p_exam_id
       and a.created_at >= v_result_at
     group by coalesce(q.category, 'general')
     order by 1;
end;
$function$;

revoke all on function public.get_exam_analysis(uuid) from public, anon;
grant execute on function public.get_exam_analysis(uuid) to authenticated;

-- ============================================================
-- 9) Live sessions: admin schedules a live class per grade; students
--    book a seat. Booking count via a security-definer function so
--    students never read each other's bookings.
-- ============================================================
create table if not exists public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  grade text not null check (grade in ('grade10', 'grade11', 'grade12')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text check (description is null or char_length(btrim(description)) <= 2000),
  starts_at timestamptz not null,
  duration_minutes integer not null default 60 check (duration_minutes between 5 and 600),
  meeting_url text check (meeting_url is null or meeting_url ~* '^https?://'),
  capacity integer check (capacity is null or capacity between 1 and 5000),
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists live_sessions_start_idx on public.live_sessions (starts_at);

alter table public.live_sessions enable row level security;
revoke all on public.live_sessions from anon;
grant select, insert, update, delete on public.live_sessions to authenticated;

drop policy if exists "Students read published live sessions" on public.live_sessions;
create policy "Students read published live sessions"
on public.live_sessions for select to authenticated
using (
  (published = true and grade = (select p.grade from public.profiles p where p.id = auth.uid()))
  or public.is_admin()
);

drop policy if exists "Admins manage live sessions" on public.live_sessions;
create policy "Admins manage live sessions"
on public.live_sessions for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create table if not exists public.live_bookings (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (session_id, user_id)
);

alter table public.live_bookings enable row level security;
revoke all on public.live_bookings from anon;
grant select, insert, delete on public.live_bookings to authenticated;

drop policy if exists "Students read own bookings" on public.live_bookings;
create policy "Students read own bookings"
on public.live_bookings for select to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Students book own seat" on public.live_bookings;
create policy "Students book own seat"
on public.live_bookings for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.live_sessions s
     where s.id = session_id
       and s.published = true
       and s.grade = (select p.grade from public.profiles p where p.id = auth.uid())
  )
);

drop policy if exists "Students cancel own booking" on public.live_bookings;
create policy "Students cancel own booking"
on public.live_bookings for delete to authenticated
using (user_id = auth.uid() or public.is_admin());

create or replace function public.live_session_seats(p_session_id uuid)
returns integer
language plpgsql
security definer
set search_path = pg_catalog
as $function$
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'auth_required';
  end if;
  return (select count(*)::integer from public.live_bookings b where b.session_id = p_session_id);
end;
$function$;

revoke all on function public.live_session_seats(uuid) from public, anon;
grant execute on function public.live_session_seats(uuid) to authenticated;
