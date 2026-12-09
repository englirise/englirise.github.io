-- Englirise: make the prerequisite gate real instead of advisory.
-- Additive only. Companion rollback: supabase_lesson_prereq_enforce_rollback.sql
--
-- 1) A lesson row no longer hands its video link to a student. public.lessons keeps
--    every other column readable; youtube_url is readable only by the teacher, and a
--    student gets the link from public.lesson_video(), which asks my_lesson_state()
--    first. A locked lesson therefore has no link to give, deep link or not.
-- 2) has_video is a generated column so the lists that only needed "is there a video"
--    keep working without the url.
--
-- Nothing here changes what an open lesson looks like: my_lesson_state() returns
-- 'open' for every lesson whose requires_quiz_pass is false, which is all of them.

alter table public.lessons
  add column if not exists has_video boolean
  generated always as (nullif(btrim(youtube_url), '') is not null) stored;

-- Column-level read rights for students. youtube_url is the column that gives the
-- lesson away, so it is left out of the grant.
revoke select on public.lessons from authenticated;
grant select (id, course_id, title, position, published, created_at, content,
              unit, publish_at, is_free, description, requires_quiz_pass, has_video)
  on public.lessons to authenticated;

-- The one way a student can get a video link. Returns null when the lesson is locked
-- for this caller, and the url for the teacher always.
create or replace function public.lesson_video(p_lesson uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
           when public.is_admin() or public.my_lesson_state(p_lesson) = 'open'
             then l.youtube_url
           else null
         end
  from public.lessons l
  where l.id = p_lesson
    and l.published
$$;

revoke all on function public.lesson_video(uuid) from public, anon;
grant execute on function public.lesson_video(uuid) to authenticated;
