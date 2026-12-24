-- Rollback for supabase_rank_and_parent.sql
-- Removes the grade leaderboard and the student's own parent-phone lookup.
-- Safe to run more than once.

drop function if exists public.grade_points_board(int);
drop function if exists public.my_parent_phone();
