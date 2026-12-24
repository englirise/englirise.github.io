-- Englirise: student weekly lesson plans
-- This adds one new table and does not alter existing tables or records.

create table if not exists public.weekly_lesson_plan (
  id uuid primary key default gen_random_uuid(),
  grade text not null check (grade in ('grade10', 'grade11', 'grade12')),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  week_start date not null check (extract(dow from week_start) = 6), -- Saturday
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  unique (grade, week_start, lesson_id)
);

create index if not exists weekly_lesson_plan_grade_week_idx
  on public.weekly_lesson_plan (grade, week_start, position);

alter table public.weekly_lesson_plan enable row level security;

drop policy if exists "Admin manages weekly lesson plan" on public.weekly_lesson_plan;
create policy "Admin manages weekly lesson plan"
  on public.weekly_lesson_plan
  for all to authenticated
  using (
    exists (
      select 1 from public.admins a
      where a.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.admins a
      where a.user_id = auth.uid()
    )
  );

drop policy if exists "Students read published plan for own grade" on public.weekly_lesson_plan;
create policy "Students read published plan for own grade"
  on public.weekly_lesson_plan
  for select to authenticated
  using (
    grade = (
      select p.grade::text
      from public.profiles p
      where p.id = auth.uid()
    )
    and exists (
      select 1
      from public.lessons l
      join public.courses c on c.id = l.course_id
      where l.id = weekly_lesson_plan.lesson_id
        and l.published = true
        and c.published = true
        and c.grade::text = weekly_lesson_plan.grade
    )
  );

grant select, insert, update, delete on public.weekly_lesson_plan to authenticated;
