-- Englirise: analytics & engagement migration (third feature set).
-- How to run: Supabase > SQL Editor > New query > paste this whole file > Run.
-- Safe to run twice.
-- Adds: lesson_notes (private student notes), favorites (lessons + vocab words),
-- study_sessions (study timer), weekly_goals, announcements (admin posts),
-- video_summaries (admin text per lesson), parent_links (unguessable revocable
-- read-only progress links). RLS everywhere: students see only their own rows,
-- admin sees all. Parent links are readable ONLY through a security-definer RPC
-- that takes the token and returns just that student's progress summary.
-- No existing rows are changed.

-- 1) Private per-lesson notes (student only, not even other students)
create table if not exists public.lesson_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  note text not null check (char_length(btrim(note)) between 1 and 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, lesson_id)
);
alter table public.lesson_notes enable row level security;
drop policy if exists "Students manage own notes" on public.lesson_notes;
create policy "Students manage own notes" on public.lesson_notes
  for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- 2) Favorites: a lesson or a vocab word
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('lesson', 'vocab')),
  ref_id uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, kind, ref_id)
);
alter table public.favorites enable row level security;
drop policy if exists "Students manage own favorites" on public.favorites;
create policy "Students manage own favorites" on public.favorites
  for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- 3) Study timer: one row per study session (minutes)
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  minutes integer not null check (minutes between 1 and 600),
  created_at timestamptz not null default now()
);
alter table public.study_sessions enable row level security;
drop policy if exists "Students manage own study sessions" on public.study_sessions;
create policy "Students manage own study sessions" on public.study_sessions
  for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- 4) Weekly goal (minutes per week), one row per student
create table if not exists public.weekly_goals (
  user_id uuid primary key references auth.users(id) on delete cascade,
  target_minutes integer not null check (target_minutes between 10 and 5000),
  updated_at timestamptz not null default now()
);
alter table public.weekly_goals enable row level security;
drop policy if exists "Students manage own weekly goal" on public.weekly_goals;
create policy "Students manage own weekly goal" on public.weekly_goals
  for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- 5) Announcements: admin posts, every signed-in student reads
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  published boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.announcements enable row level security;
drop policy if exists "Students read published announcements" on public.announcements;
create policy "Students read published announcements" on public.announcements
  for select to authenticated using (published = true or public.is_admin());
drop policy if exists "Admin manages announcements" on public.announcements;
create policy "Admin manages announcements" on public.announcements
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 6) Video summaries: admin writes a text summary per lesson; students of the grade read
create table if not exists public.video_summaries (
  lesson_id uuid primary key references public.lessons(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  updated_at timestamptz not null default now()
);
alter table public.video_summaries enable row level security;
drop policy if exists "Students read summaries of own grade lessons" on public.video_summaries;
create policy "Students read summaries of own grade lessons" on public.video_summaries
  for select to authenticated
  using (public.is_admin() or exists (
    select 1 from public.lessons l
    join public.courses c on c.id = l.course_id
    join public.profiles p on p.id = auth.uid()
    where l.id = lesson_id and c.grade = p.grade
  ));
drop policy if exists "Admin manages summaries" on public.video_summaries;
create policy "Admin manages summaries" on public.video_summaries
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 7) Parent links: unguessable revocable token per student, read-only progress.
--    The table itself is admin/student-owner only; parents use the RPC below.
create table if not exists public.parent_links (
  token uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.parent_links enable row level security;
drop policy if exists "Admin manages parent links" on public.parent_links;
create policy "Admin manages parent links" on public.parent_links
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Student reads own parent links" on public.parent_links;
create policy "Student reads own parent links" on public.parent_links
  for select to authenticated using (user_id = auth.uid());

-- Read-only progress by token. Callable without login (anon): the 128-bit random
-- token IS the authorization. Returns only what a parent needs: first name, grade,
-- lessons completed, exam history, current streak. Nothing else is exposed.
create or replace function public.parent_progress(p_token uuid)
returns table (
  first_name text,
  grade text,
  lessons_done integer,
  exams_taken integer,
  avg_score_pct integer,
  streak_days integer
)
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_uid uuid;
  v_lessons int := 0;
  v_exams int := 0;
  v_avg int := 0;
  v_streak int := 0;
  v_day date;
begin
  select pl.user_id into v_uid from public.parent_links pl
   where pl.token = p_token and pl.active = true;
  if v_uid is null then
    return;
  end if;
  select count(*)::int into v_lessons
    from public.lesson_progress lp where lp.user_id = v_uid;
  select count(*)::int,
         coalesce(round(avg(case when er.total > 0 then er.score::numeric * 100 / er.total end)), 0)::int
    into v_exams, v_avg
    from public.exam_results er where er.user_id = v_uid;
  -- streak: consecutive days ending today/yesterday with a completed lesson or exam
  v_streak := 0;
  v_day := current_date;
  if not exists (
    select 1 from public.lesson_progress lp where lp.user_id = v_uid and lp.completed_at::date = v_day
  ) and not exists (
    select 1 from public.exam_results er where er.user_id = v_uid and er.created_at::date = v_day
  ) then
    v_day := v_day - 1;
  end if;
  while exists (
    select 1 from public.lesson_progress lp where lp.user_id = v_uid and lp.completed_at::date = v_day
  ) or exists (
    select 1 from public.exam_results er where er.user_id = v_uid and er.created_at::date = v_day
  ) loop
    v_streak := v_streak + 1;
    v_day := v_day - 1;
  end loop;
  return query
    select split_part(coalesce(p.full_name, 'الطالب'), ' ', 1)::text,
           p.grade::text, v_lessons, v_exams, v_avg, v_streak
      from public.profiles p where p.id = v_uid;
end;
$function$;
revoke all on function public.parent_progress(uuid) from public;
grant execute on function public.parent_progress(uuid) to anon, authenticated;

-- NOTE: lesson_progress is tracked with completed_at (used by the streak
-- card already). If your progress table is named differently, adjust the two
-- references above before running.
