-- Rollback for 20261215182000_exam_plan_month.sql.
-- Drops the optional month column and its check. The page falls back to
-- working the month out from the exam's unit and lesson name.

alter table public.exams drop constraint if exists exams_plan_month_check;
alter table public.exams drop column if exists plan_month;
