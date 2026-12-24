-- Englirise: students can play the listening audio in the lesson-files bucket.
-- Applied directly to the live database on Dec 12, 2026 to fix listening for
-- students; kept here so a rebuilt database gets the same policy.
-- Run once in the Supabase SQL editor. Safe to run twice.

drop policy if exists "Students read listening audio" on storage.objects;
create policy "Students read listening audio" on storage.objects for select to authenticated
using (bucket_id = 'lesson-files' and name like 'listening/%');

-- rollback: drop policy "Students read listening audio" on storage.objects;
