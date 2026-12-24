-- Undo supabase_access_period_signup.sql. Restores the two policies exactly as they were before.
alter policy "Students read activated course lessons" on public.lessons
using (published AND (EXISTS (
  SELECT 1 FROM course_access a JOIN courses c ON c.id = a.course_id
  WHERE a.user_id = auth.uid() AND a.course_id = lessons.course_id AND c.published
)));

alter policy "Students read accessible lesson files" on public.lesson_files
using (EXISTS (
  SELECT 1 FROM lessons l JOIN courses c ON c.id = l.course_id
  WHERE l.id = lesson_files.lesson_id AND l.published AND c.published AND (
    ((c.requires_code = false) AND (c.grade = (SELECT p.grade FROM profiles p WHERE p.id = auth.uid())))
    OR (EXISTS (SELECT 1 FROM course_access a WHERE a.user_id = auth.uid() AND a.course_id = c.id))
  )
));

drop function if exists public.apply_signup_extras();
-- Dropping the columns deletes any access periods and student types saved since. Run only if you accept that.
alter table public.courses drop column if exists access_days;
alter table public.profiles drop column if exists student_type;
