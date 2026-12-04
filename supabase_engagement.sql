-- Englirise: lesson engagement features (vocab bank, lesson quizzes, lesson Q&A)
-- Run once in Supabase SQL Editor (paste this whole file > Run). Safe to run twice.
-- Creates 4 new tables + 2 RPC functions. No existing table or row is changed,
-- except lessons gains a created_at column if it does not have one (default now()).

-- lessons.created_at: used for the "new lesson" badge on the courses page.
alter table public.lessons
  add column if not exists created_at timestamptz not null default now();

-- ============================================================
-- 1) Vocabulary bank: admin-managed words per grade and unit.
--    Students read only their own grade's words; admins manage everything.
-- ============================================================
create table if not exists public.vocab_words (
  id uuid primary key default gen_random_uuid(),
  grade text not null check (grade in ('grade10', 'grade11', 'grade12')),
  unit smallint check (unit between 1 and 6),
  word text not null check (char_length(btrim(word)) between 1 and 120),
  meaning text not null check (char_length(btrim(meaning)) between 1 and 300),
  example text check (example is null or char_length(btrim(example)) <= 500),
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists vocab_words_grade_unit_idx
  on public.vocab_words (grade, unit, position);

alter table public.vocab_words enable row level security;

revoke all on public.vocab_words from anon;
grant select, insert, update, delete on public.vocab_words to authenticated;

drop policy if exists "Students read own grade vocab" on public.vocab_words;
create policy "Students read own grade vocab"
on public.vocab_words for select to authenticated
using (
  grade = (select p.grade from public.profiles p where p.id = auth.uid())
  or public.is_admin()
);

drop policy if exists "Admins manage vocab" on public.vocab_words;
create policy "Admins manage vocab"
on public.vocab_words for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- ============================================================
-- 2) Lesson quizzes: per-lesson practice questions, auto-graded.
--    Correct keys live in a separate admin-only table; grading happens
--    in submit_lesson_quiz (security definer), so students never read keys.
-- ============================================================
create table if not exists public.lesson_quiz_questions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  position integer not null default 0,
  question text not null check (char_length(btrim(question)) between 1 and 1200),
  options jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists lesson_quiz_questions_lesson_idx
  on public.lesson_quiz_questions (lesson_id, position);

alter table public.lesson_quiz_questions enable row level security;

revoke all on public.lesson_quiz_questions from anon;
grant select, insert, update, delete on public.lesson_quiz_questions to authenticated;

drop policy if exists "Students read quiz questions for published lessons" on public.lesson_quiz_questions;
create policy "Students read quiz questions for published lessons"
on public.lesson_quiz_questions for select to authenticated
using (
  exists (
    select 1
    from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = lesson_id
      and l.published = true
      and c.published = true
  )
  or public.is_admin()
);

drop policy if exists "Admins manage quiz questions" on public.lesson_quiz_questions;
create policy "Admins manage quiz questions"
on public.lesson_quiz_questions for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create table if not exists public.lesson_quiz_answers (
  question_id uuid primary key references public.lesson_quiz_questions(id) on delete cascade,
  correct_index integer not null check (correct_index >= 0)
);

alter table public.lesson_quiz_answers enable row level security;

revoke all on public.lesson_quiz_answers from anon;
grant select, insert, update, delete on public.lesson_quiz_answers to authenticated;

drop policy if exists "Admins manage quiz answers" on public.lesson_quiz_answers;
create policy "Admins manage quiz answers"
on public.lesson_quiz_answers for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create table if not exists public.lesson_quiz_results (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  score integer not null check (score >= 0),
  total integer not null check (total > 0),
  created_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

alter table public.lesson_quiz_results enable row level security;

revoke all on public.lesson_quiz_results from anon;
grant select, insert, update, delete on public.lesson_quiz_results to authenticated;

drop policy if exists "Users read own quiz results" on public.lesson_quiz_results;
create policy "Users read own quiz results"
on public.lesson_quiz_results for select to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Admins manage quiz results" on public.lesson_quiz_results;
create policy "Admins manage quiz results"
on public.lesson_quiz_results for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Atomically save a quiz question and its correct-answer key (admin only).
create or replace function public.admin_save_lesson_quiz_question(
  p_lesson_id uuid,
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

  if p_lesson_id is null then
    raise exception using errcode = '22023', message = 'lesson_id_required';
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

  insert into public.lesson_quiz_questions (lesson_id, position, question, options)
  values (p_lesson_id, p_position, btrim(p_question), p_options)
  returning id into v_question_id;

  insert into public.lesson_quiz_answers (question_id, correct_index)
  values (v_question_id, p_correct_index);

  return v_question_id;
end;
$function$;

revoke all on function public.admin_save_lesson_quiz_question(uuid, integer, text, jsonb, integer) from public, anon;
grant execute on function public.admin_save_lesson_quiz_question(uuid, integer, text, jsonb, integer) to authenticated;

-- Grade a quiz server-side and store the student's best score.
-- Returns jsonb: {"score": n, "total": m}. Unlimited retakes; best score kept.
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

  for v_q in
    select q.id, a.correct_index
      from public.lesson_quiz_questions q
      join public.lesson_quiz_answers a on a.question_id = q.id
     where q.lesson_id = p_lesson_id
  loop
    v_raw := p_answers ->> (v_q.id::text);
    if v_raw is not null and v_raw ~ '^[0-9]+$' and v_raw::integer = v_q.correct_index then
      v_score := v_score + 1;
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
-- 3) Lesson Q&A: students ask a question on a lesson; the admin answers.
--    Students read/insert only their own questions and cannot set answers.
-- ============================================================
create table if not exists public.lesson_questions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question text not null check (char_length(btrim(question)) between 1 and 1200),
  answer text check (answer is null or char_length(btrim(answer)) between 1 and 2000),
  answered_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists lesson_questions_lesson_idx
  on public.lesson_questions (lesson_id, created_at);
create index if not exists lesson_questions_user_idx
  on public.lesson_questions (user_id, created_at);

alter table public.lesson_questions enable row level security;

revoke all on public.lesson_questions from anon;
grant select, insert, update, delete on public.lesson_questions to authenticated;

drop policy if exists "Students read own lesson questions" on public.lesson_questions;
create policy "Students read own lesson questions"
on public.lesson_questions for select to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Students ask lesson questions" on public.lesson_questions;
create policy "Students ask lesson questions"
on public.lesson_questions for insert to authenticated
with check (
  user_id = auth.uid()
  and answer is null
  and answered_at is null
);

drop policy if exists "Admins manage lesson questions" on public.lesson_questions;
create policy "Admins manage lesson questions"
on public.lesson_questions for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- ============================================================
-- 4) Lesson files (PDF/worksheets links): the table already exists and the
--    course page reads it. These policies make student reads and admin
--    management explicit; they are additive to any existing policies.
-- ============================================================
alter table public.lesson_files enable row level security;

revoke all on public.lesson_files from anon;
grant select, insert, update, delete on public.lesson_files to authenticated;

drop policy if exists "Students read files of published lessons" on public.lesson_files;
drop policy if exists "Students read own grade lesson files" on public.lesson_files;
drop policy if exists "Students read accessible lesson files" on public.lesson_files;
create policy "Students read accessible lesson files"
on public.lesson_files for select to authenticated
using (
  exists (
    select 1
    from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = lesson_id
      and l.published = true
      and c.published = true
      and (
        (c.requires_code = false and c.grade = (select p.grade from public.profiles p where p.id = auth.uid()))
        or exists (
          select 1 from public.course_access a
          where a.user_id = auth.uid() and a.course_id = c.id
        )
      )
  )
);

drop policy if exists "Admins manage lesson files" on public.lesson_files;
create policy "Admins manage lesson files"
on public.lesson_files for all to authenticated
using (public.is_admin())
with check (public.is_admin());
