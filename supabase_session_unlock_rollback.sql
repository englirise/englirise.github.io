-- Rollback for supabase_session_unlock.sql
drop function if exists public.record_vocab_test(smallint, smallint, smallint);
drop table if exists public.vocab_test_results;
alter table public.courses drop column if exists gate_lessons;
