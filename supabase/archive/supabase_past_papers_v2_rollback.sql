-- Rollback for supabase_past_papers_v2.sql.
-- Drops the models and attempts, and detaches questions (existing past_papers rows stay).
drop function if exists public.grade_past_paper(uuid, jsonb, integer);
drop table if exists public.past_paper_attempts;
alter table public.past_papers
  drop column if exists paper_set_id,
  drop column if exists position,
  drop column if exists explanation;
drop table if exists public.past_paper_sets;
