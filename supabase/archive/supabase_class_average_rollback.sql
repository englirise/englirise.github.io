-- Rollback for supabase_class_average.sql: removes the class-average function only.
-- No table or row is touched, so nothing else has to be undone.
drop function if exists public.my_class_average();
