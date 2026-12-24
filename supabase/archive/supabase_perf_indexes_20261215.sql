-- Englirise: indexes for the reads every page load makes.
-- The box is a NANO instance (0.5 GB RAM) and statements are being cancelled at
-- the 8s limit. lesson_progress had an index on lesson_id only, and exam_attempts
-- on exam_id only, so "my rows" (user_id = auth.uid(), used by RLS and by every
-- course-page read) scanned the whole table. Additive and safe: no data changes.
create index if not exists lesson_progress_user_idx on public.lesson_progress (user_id);
create index if not exists lesson_progress_user_lesson_idx on public.lesson_progress (user_id, lesson_id);
create index if not exists exam_attempts_user_idx on public.exam_attempts (user_id);
create index if not exists exam_attempts_user_exam_idx on public.exam_attempts (user_id, exam_id);
create index if not exists exam_results_user_idx on public.exam_results (user_id);
create index if not exists study_sessions_user_idx on public.study_sessions (user_id);
create index if not exists favorites_user_idx on public.favorites (user_id);
create index if not exists student_notes_user_idx on public.student_notes (user_id);
analyze public.lesson_progress;
analyze public.exam_attempts;
