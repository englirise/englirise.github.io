-- Rollback for supabase_public_stats.sql: removes the public stats function only.
-- No table or row is touched. The stats page stops showing numbers.
drop function if exists public.public_stats();
