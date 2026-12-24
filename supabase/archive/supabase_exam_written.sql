-- Written (essay) answers for exams, as a separate additive layer beside the
-- multiple-choice path. Nothing here touches exam_questions, exam_answers,
-- exam_results or submit_exam, so a multiple-choice exam behaves exactly as before.
-- Rollback: supabase_exam_written_rollback.sql

create table if not exists public.exam_written_questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  position int not null default 1,
  question text not null,
  max_mark int not null default 10,
  created_at timestamptz not null default now()
);
create index if not exists exam_written_questions_exam_idx
  on public.exam_written_questions (exam_id, position);

create table if not exists public.exam_written_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.exam_written_questions(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  answer_text text not null default '',
  submitted_at timestamptz not null default now(),
  mark int,
  marked_by uuid,
  marked_at timestamptz,
  unique (question_id, user_id)
);
create index if not exists exam_written_answers_exam_idx
  on public.exam_written_answers (exam_id, user_id);
create index if not exists exam_written_answers_user_idx
  on public.exam_written_answers (user_id);

alter table public.exam_written_questions enable row level security;
alter table public.exam_written_answers enable row level security;

-- Questions: every signed-in user may read them (they are on the paper);
-- only an admin may create or change them.
drop policy if exists ewq_read on public.exam_written_questions;
create policy ewq_read on public.exam_written_questions
  for select to authenticated using (true);
drop policy if exists ewq_admin_write on public.exam_written_questions;
create policy ewq_admin_write on public.exam_written_questions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Answers: a student reads and writes only their own, and cannot touch a mark.
-- An admin reads and marks everyone's.
drop policy if exists ewa_read on public.exam_written_answers;
create policy ewa_read on public.exam_written_answers
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists ewa_insert on public.exam_written_answers;
create policy ewa_insert on public.exam_written_answers
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists ewa_update_own on public.exam_written_answers;
create policy ewa_update_own on public.exam_written_answers
  for update to authenticated
  using (user_id = auth.uid() and mark is null)
  with check (user_id = auth.uid() and mark is null);
drop policy if exists ewa_admin_all on public.exam_written_answers;
create policy ewa_admin_all on public.exam_written_answers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.exam_written_questions to authenticated;
grant select, insert, update on public.exam_written_answers to authenticated;

-- Table privileges for the signed-in role. Row-level security above still decides
-- who may touch which row: these grants only let an admin's browser reach the
-- tables at all. Added after a live check showed the authoring insert was refused
-- with 42501 (no INSERT grant on exam_written_questions).
grant insert, update, delete on public.exam_written_questions to authenticated;
grant delete on public.exam_written_answers to authenticated;
