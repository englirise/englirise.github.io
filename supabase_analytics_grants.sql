-- Table privileges for signed-in users. Row level security policies still decide which rows are visible.
grant select, insert, update, delete on public.lesson_notes, public.favorites, public.study_sessions, public.weekly_goals, public.announcements, public.video_summaries, public.parent_links to authenticated;
