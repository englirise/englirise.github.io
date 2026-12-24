-- Englirise: خطة 30 يوم قبل الامتحان (30-day pre-exam plan).
-- One table for the student's own plan tasks. The plan itself is generated in the
-- browser from his remaining lessons and the next exam; this table only remembers
-- which task he ticked off, so it survives a reload and a phone change.
-- Additive: nothing existing is touched. Safe to run twice.

create table if not exists public.study_plan_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  plan_id text not null check (char_length(plan_id) between 1 and 40),
  day_date date not null,
  position smallint not null default 0 check (position >= 0),
  kind text not null check (kind in ('lesson', 'quiz', 'review', 'exam')),
  lesson_id uuid references public.lessons(id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  done boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, plan_id, day_date, position)
);

create index if not exists study_plan_tasks_user_plan_idx
  on public.study_plan_tasks (user_id, plan_id, day_date);

alter table public.study_plan_tasks enable row level security;
revoke all on public.study_plan_tasks from anon;
grant select, insert, update, delete on public.study_plan_tasks to authenticated;

drop policy if exists "Own plan tasks" on public.study_plan_tasks;
create policy "Own plan tasks" on public.study_plan_tasks for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());
