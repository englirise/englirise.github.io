-- Rollback for 20261215181500_week_plan_video_access.sql.
-- Removes the student read policy for week-plan/ videos. Students then go back
-- to seeing «الفيديو مش متاح دلوقتي» in the weekly-plan block; admins are unaffected.

drop policy if exists "Students read week-plan videos" on storage.objects;
