-- Rollback for supabase_points_store.sql: removes the points store only.
-- Nothing else in the database is affected; no existing table or row is touched.
drop function if exists public.redeem_reward(uuid);
drop function if exists public.my_points_balance();
drop function if exists public.student_points(uuid);
drop table if exists public.reward_redemptions;
drop table if exists public.rewards;
