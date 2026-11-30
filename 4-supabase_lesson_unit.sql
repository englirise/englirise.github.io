-- Englirise: unit number on lessons (for unit-pair cards on the lessons page)
-- Adds one column and one index and does not alter existing rows:
-- unit stays NULL until a lesson is assigned from the admin panel.
-- Run in the Supabase SQL editor. Existing RLS policies are unaffected.

alter table public.lessons
  add column if not exists unit smallint check (unit between 1 and 6);

create index if not exists lessons_course_unit_idx
  on public.lessons (course_id, unit);

comment on column public.lessons.unit is
  'Unit number 1-6. The lessons page groups units 1&2, 3&4 and 5&6 into cards. NULL = not assigned (shown under "دروس أخرى").';
