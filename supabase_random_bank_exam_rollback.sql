-- Rollback for supabase_random_bank_exam.sql
-- Removes everything that migration added. Nothing that existed before is touched.
-- Run this only to undo the randomized bank exams feature.

drop function if exists public.submit_bank_exam(uuid, jsonb);
drop function if exists public.bank_exam_questions(uuid);

drop policy if exists "Admins manage attempt questions" on public.exam_attempt_questions;
drop policy if exists "Students read own attempt questions" on public.exam_attempt_questions;
drop table if exists public.exam_attempt_questions;

alter table public.exams
  drop column if exists bank_draw_count,
  drop column if exists bank_unit,
  drop column if exists bank_difficulty;
