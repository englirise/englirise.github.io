-- Englirise RLS hardening and lesson progress migration
-- Verified against the live public schema on 2026-11-30.
-- This migration creates the lesson progress table and changes policies only;
-- it does not delete application data.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.admins a
    where a.user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- Enable RLS on every live application table.
alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.courses enable row level security;
alter table public.lessons enable row level security;
alter table public.exams enable row level security;
alter table public.exam_questions enable row level security;
alter table public.exam_answers enable row level security;
alter table public.exam_results enable row level security;
alter table public.weekly_lesson_plan enable row level security;

-- Profiles: students can read/update their own profile; admins can manage all.
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile"
on public.profiles for select to authenticated
using (id = auth.uid() or public.is_admin());

drop policy if exists "Admins manage profiles" on public.profiles;
create policy "Admins manage profiles"
on public.profiles for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Keep the existing student self-update behavior, but make it explicit.
drop policy if exists "Students can update own profile" on public.profiles;
create policy "Students can update own profile"
on public.profiles for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

-- Admin membership is not readable by anon users. Admin checks use the
-- security-definer helper above to avoid exposing the membership table.
drop policy if exists "Admin reads own row" on public.admins;
drop policy if exists "Admins read admin memberships" on public.admins;
create policy "Admins read admin memberships"
on public.admins for select to authenticated
using (public.is_admin() and user_id = auth.uid());

drop policy if exists "Admins manage admin memberships" on public.admins;
create policy "Admins manage admin memberships"
on public.admins for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Courses: public users see published courses; admins manage all courses.
alter table public.courses add column if not exists requires_code boolean not null default false;
drop policy if exists "Public read published courses" on public.courses;
drop policy if exists "Anyone reads published courses" on public.courses;
drop policy if exists "Students read own grade courses" on public.courses;
drop policy if exists "Admin manages courses" on public.courses;
drop policy if exists "Admins manage courses" on public.courses;
create policy "Public read published courses"
on public.courses for select to anon, authenticated
using (published = true or public.is_admin());

create policy "Admins manage courses"
on public.courses for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Lessons: students see published lessons only for their own grade and only
-- when the course does not require an activation code; admins manage all.
drop policy if exists "Students read own grade lessons" on public.lessons;
drop policy if exists "Anyone reads published lessons" on public.lessons;
drop policy if exists "Public read published lessons" on public.lessons;
drop policy if exists "Admin manages lessons" on public.lessons;
drop policy if exists "Admins manage lessons" on public.lessons;
create policy "Students read own grade lessons"
on public.lessons for select to authenticated
using (
  published = true
  and exists (
    select 1
    from public.courses c
    where c.id = course_id
      and c.published = true
      and c.requires_code = false
      and c.grade = (select p.grade from public.profiles p where p.id = auth.uid())
  )
);

create policy "Admins manage lessons"
on public.lessons for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Exams and questions: students see only published exams/questions for their
-- profile grade; admins manage all of them.
drop policy if exists "Students read own grade exams" on public.exams;
drop policy if exists "Students read published exams" on public.exams;
drop policy if exists "Admin manages exams" on public.exams;
drop policy if exists "Admins manage exams" on public.exams;
create policy "Students read published exams"
on public.exams for select to authenticated
using (
  (
    published = true
    and grade = (select p.grade from public.profiles p where p.id = auth.uid())
  )
  or public.is_admin()
);

create policy "Admins manage exams"
on public.exams for all to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Students read own grade questions" on public.exam_questions;
drop policy if exists "Students read questions for published exams" on public.exam_questions;
drop policy if exists "Admin manages questions" on public.exam_questions;
drop policy if exists "Admins manage exam questions" on public.exam_questions;
create policy "Students read questions for published exams"
on public.exam_questions for select to authenticated
using (
  exists (
    select 1
    from public.exams e
    where e.id = exam_id
      and e.published = true
      and e.grade = (select p.grade from public.profiles p where p.id = auth.uid())
  )
  or public.is_admin()
);

create policy "Admins manage exam questions"
on public.exam_questions for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Correct answers are never exposed to students. The submit_exam RPC should
-- remain the only student-facing path that evaluates answers.
drop policy if exists "Admin manages answers" on public.exam_answers;
drop policy if exists "Admins manage answers" on public.exam_answers;
drop policy if exists "Admin manages exam answers" on public.exam_answers;
drop policy if exists "Admins manage exam answers" on public.exam_answers;
create policy "Admins manage exam answers"
on public.exam_answers for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Results: students read only their own results; admins can review/manage all.
drop policy if exists "Admin reads results" on public.exam_results;
drop policy if exists "Students read own results" on public.exam_results;
drop policy if exists "Users read own exam results" on public.exam_results;
drop policy if exists "Admins manage exam results" on public.exam_results;
create policy "Users read own exam results"
on public.exam_results for select to authenticated
using (user_id = auth.uid() or public.is_admin());

create policy "Admins manage exam results"
on public.exam_results for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Weekly lesson plan: admins manage it; students read only published lessons
-- from their own grade and matching published courses.
drop policy if exists "Admin manages weekly lesson plan" on public.weekly_lesson_plan;
drop policy if exists "Students read published plan for own grade" on public.weekly_lesson_plan;
create policy "Admin manages weekly lesson plan"
on public.weekly_lesson_plan for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy "Students read published plan for own grade"
on public.weekly_lesson_plan for select to authenticated
using (
  grade = (select p.grade::text from public.profiles p where p.id = auth.uid())
  and exists (
    select 1
    from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = lesson_id
      and l.published = true
      and c.published = true
      and c.grade::text = weekly_lesson_plan.grade
  )
);

-- Lesson progress: each authenticated student can manage only their own
-- completion records. The composite key prevents duplicate completions.
create table if not exists public.lesson_progress (
  user_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  lesson_id uuid not null
    references public.lessons(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create index if not exists lesson_progress_lesson_id_idx
on public.lesson_progress (lesson_id);

alter table public.lesson_progress enable row level security;

revoke all on table public.lesson_progress from anon;
grant select, insert, update, delete on table public.lesson_progress to authenticated;

drop policy if exists "Users read own lesson progress" on public.lesson_progress;
create policy "Users read own lesson progress"
on public.lesson_progress for select to authenticated
using (user_id = auth.uid());

drop policy if exists "Users insert own lesson progress" on public.lesson_progress;
create policy "Users insert own lesson progress"
on public.lesson_progress for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "Users delete own lesson progress" on public.lesson_progress;
create policy "Users delete own lesson progress"
on public.lesson_progress for delete to authenticated
using (user_id = auth.uid());

drop policy if exists "Admins manage lesson progress" on public.lesson_progress;
create policy "Admins manage lesson progress"
on public.lesson_progress for all to authenticated
using (public.is_admin())
with check (public.is_admin());
