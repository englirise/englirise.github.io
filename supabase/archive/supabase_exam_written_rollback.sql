-- Rollback for supabase_exam_written.sql. Drops only the two tables that file
-- creates; the multiple-choice exam tables and submit_exam are never touched.
drop table if exists public.exam_written_answers;
drop table if exists public.exam_written_questions;
