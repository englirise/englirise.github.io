-- Englirise batch 2: optional course access period + optional sign-up extras.
-- ADDITIVE and OFF by default:
--  * courses.access_days (NULL = no expiry, which is every course today).
--  * profiles.student_type (NULL for everyone today; 'center' or 'online').
--  * Two lesson-reading policies get one extra condition that is true whenever access_days is NULL,
--    so no existing student loses access. It only matters for courses activated by code
--    (courses with requires_code = true). Courses open by grade ignore it.
--  * apply_signup_extras(): copies the optional student type and parent number a NEW student typed at
--    sign-up into profiles / parent_contacts. Existing accounts have no such data, so it does nothing for them.
-- Rollback: supabase_access_period_signup_rollback.sql

alter table public.courses add column if not exists access_days integer
  check (access_days is null or access_days between 1 and 3650);
alter table public.profiles add column if not exists student_type text
  check (student_type is null or student_type in ('center', 'online'));

alter policy "Students read activated course lessons" on public.lessons
using (published AND (EXISTS (
  SELECT 1 FROM course_access a JOIN courses c ON c.id = a.course_id
  WHERE a.user_id = auth.uid() AND a.course_id = lessons.course_id AND c.published
    AND (c.access_days IS NULL OR a.granted_at + make_interval(days => c.access_days) > now())
)));

alter policy "Students read accessible lesson files" on public.lesson_files
using (EXISTS (
  SELECT 1 FROM lessons l JOIN courses c ON c.id = l.course_id
  WHERE l.id = lesson_files.lesson_id AND l.published AND c.published AND (
    ((c.requires_code = false) AND (c.grade = (SELECT p.grade FROM profiles p WHERE p.id = auth.uid())))
    OR (EXISTS (SELECT 1 FROM course_access a
                WHERE a.user_id = auth.uid() AND a.course_id = c.id
                  AND (c.access_days IS NULL OR a.granted_at + make_interval(days => c.access_days) > now())))
  )
));

create or replace function public.apply_signup_extras()
returns void
language plpgsql security definer set search_path = public as $$
declare m jsonb; t text; pp text; sp text;
begin
  if auth.uid() is null then return; end if;
  select raw_user_meta_data into m from auth.users where id = auth.uid();
  if m is null then return; end if;
  t := m ->> 'student_type';
  if t in ('center', 'online') then
    update public.profiles set student_type = t where id = auth.uid() and student_type is null;
  end if;
  pp := m ->> 'parent_phone';
  sp := m ->> 'phone';
  if pp ~ '^01[0125][0-9]{8}$' and pp is distinct from sp then
    insert into public.parent_contacts (student_id, parent_phone)
    values (auth.uid(), '20' || substr(pp, 2))
    on conflict (student_id) do nothing;
  end if;
end $$;
revoke all on function public.apply_signup_extras() from public, anon;
grant execute on function public.apply_signup_extras() to authenticated;
