-- Rollback for supabase_lesson_prereq_enforce.sql. Safe to run any time.
-- Puts the whole lessons table back in students' hands, video link included.

drop function if exists public.lesson_video(uuid);

revoke select (id, course_id, title, position, published, created_at, content,
               unit, publish_at, is_free, description, requires_quiz_pass, has_video)
  on public.lessons from authenticated;
grant select on public.lessons to authenticated;

alter table public.lessons drop column if exists has_video;
