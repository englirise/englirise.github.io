-- Week-plan videos: let signed-in students read them.
-- The weekly-plan clips live in the private bucket lesson-files under week-plan/
-- and are named in code (WEEK_VIDEOS in course.html and js/course-units-v4.js).
-- They have no row in public.lesson_files, so the policy
-- "Students read accessible lesson-files objects" (supabase_practice_files.sql)
-- denied students the signed URL and the block showed «الفيديو مش متاح دلوقتي»,
-- while admins played it through the permissive admin policy.
-- This adds a narrow select policy: week-plan/ objects only, students only.
-- It does not touch any other path in the bucket, and it grants no write access.

drop policy if exists "Students read week-plan videos" on storage.objects;
create policy "Students read week-plan videos"
on storage.objects for select to authenticated
using (bucket_id = 'lesson-files' and name like 'week-plan/%');
