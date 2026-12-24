-- Undo supabase_my_grades.sql (removes only the new function).
drop function if exists public.my_grade_rank();
