-- Englirise: امتحانات عشوائية من بنك الأسئلة (randomized bank exams)
-- ADDITIVE ONLY. Rollback: supabase_random_bank_exam_rollback.sql
-- Each student gets a different paper: the questions are drawn once, server side,
-- when the attempt starts, and stored per attempt so grading is stable.
-- Students never see correct answers: the bank stays admin-only.

-- 1) An exam can be marked as a bank exam: how many questions to draw, and from where.
alter table public.exams
  add column if not exists bank_draw_count integer
    check (bank_draw_count is null or bank_draw_count between 1 and 100),
  add column if not exists bank_unit smallint
    check (bank_unit is null or bank_unit between 1 and 6),
  add column if not exists bank_difficulty text
    check (bank_difficulty is null or bank_difficulty in ('easy', 'medium', 'hard'));

-- 2) The paper a student actually got.
create table if not exists public.exam_attempt_questions (
  attempt_id uuid not null references public.exam_attempts(id) on delete cascade,
  pos integer not null check (pos >= 1),
  bank_question_id uuid not null references public.exam_question_bank(id) on delete cascade,
  primary key (attempt_id, pos)
);

alter table public.exam_attempt_questions enable row level security;
revoke all on table public.exam_attempt_questions from public, anon;
grant select on table public.exam_attempt_questions to authenticated;

drop policy if exists "Students read own attempt questions" on public.exam_attempt_questions;
create policy "Students read own attempt questions"
  on public.exam_attempt_questions for select to authenticated
  using (exists (
    select 1 from public.exam_attempts a
    where a.id = exam_attempt_questions.attempt_id and a.user_id = auth.uid()
  ));

drop policy if exists "Admins manage attempt questions" on public.exam_attempt_questions;
create policy "Admins manage attempt questions"
  on public.exam_attempt_questions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 3) Draw the paper (once per attempt) and return it without the answers.
create or replace function public.bank_exam_questions(p_exam_id uuid)
returns table(pos integer, question text, options jsonb)
language plpgsql security definer set search_path = pg_catalog
as $f$
declare
  v_uid uuid := auth.uid();
  v_exam public.exams%rowtype;
  v_attempt public.exam_attempts%rowtype;
  v_n integer;
begin
  if v_uid is null then raise exception using errcode = '42501', message = 'login_required'; end if;

  select * into v_exam from public.exams e where e.id = p_exam_id and e.published;
  if not found then raise exception using errcode = 'P0001', message = 'exam_not_available'; end if;

  v_n := coalesce(v_exam.bank_draw_count, 0);
  if v_n < 1 then raise exception using errcode = 'P0001', message = 'not_a_bank_exam'; end if;

  select * into v_attempt from public.exam_attempts a
    where a.user_id = v_uid and a.exam_id = p_exam_id;
  if not found then raise exception using errcode = 'P0001', message = 'attempt_not_started'; end if;
  if v_attempt.expires_at is not null and now() > v_attempt.expires_at + interval '30 seconds' then
    raise exception using errcode = 'P0001', message = 'exam_attempt_expired';
  end if;

  insert into public.exam_attempt_questions (attempt_id, pos, bank_question_id)
  select v_attempt.id, row_number() over (), q.id
  from (
    select b.id
    from public.exam_question_bank b
    where b.grade = v_exam.grade
      and (v_exam.bank_unit is null or b.unit = v_exam.bank_unit)
      and (v_exam.bank_difficulty is null or b.difficulty = v_exam.bank_difficulty)
    order by random()
    limit v_n
  ) q
  on conflict do nothing;

  return query
    select aq.pos, b.question, b.options
    from public.exam_attempt_questions aq
    join public.exam_question_bank b on b.id = aq.bank_question_id
    where aq.attempt_id = v_attempt.id
    order by aq.pos;
end;
$f$;
revoke all on function public.bank_exam_questions(uuid) from public, anon;
grant execute on function public.bank_exam_questions(uuid) to authenticated;

-- 4) Grade that paper and record the one attempt, same rules as a normal exam.
create or replace function public.submit_bank_exam(p_exam_id uuid, p_answers jsonb)
returns table(score integer, total integer)
language plpgsql security definer set search_path = pg_catalog
as $f$
declare
  v_uid uuid := auth.uid();
  v_attempt public.exam_attempts%rowtype;
  v_total integer := 0;
  v_score integer := 0;
begin
  if v_uid is null then raise exception using errcode = '42501', message = 'login_required'; end if;

  select * into v_attempt from public.exam_attempts a
    where a.user_id = v_uid and a.exam_id = p_exam_id;
  if not found then raise exception using errcode = 'P0001', message = 'attempt_not_started'; end if;

  select count(*) into v_total
  from public.exam_attempt_questions aq where aq.attempt_id = v_attempt.id;
  if v_total < 1 then raise exception using errcode = 'P0001', message = 'no_questions_drawn'; end if;

  select count(*) into v_score
  from public.exam_attempt_questions aq
  join public.exam_question_bank b on b.id = aq.bank_question_id
  where aq.attempt_id = v_attempt.id
    and (p_answers ->> aq.pos::text)::int = b.correct_index;

  insert into public.exam_results (user_id, exam_id, score, total)
  values (v_uid, p_exam_id, v_score, v_total)
  on conflict do nothing;

  return query select v_score, v_total;
end;
$f$;
revoke all on function public.submit_bank_exam(uuid, jsonb) from public, anon;
grant execute on function public.submit_bank_exam(uuid, jsonb) to authenticated;
