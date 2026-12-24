-- Set 4: writing room, lesson ratings, suggestion box. RLS: students own rows, admin all.
create table if not exists public.writing_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 6000),
  feedback text check (feedback is null or char_length(feedback) <= 4000),
  feedback_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.writing_submissions enable row level security;
drop policy if exists "Students read own writing" on public.writing_submissions;
create policy "Students read own writing" on public.writing_submissions
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "Students add own writing" on public.writing_submissions;
create policy "Students add own writing" on public.writing_submissions
  for insert to authenticated with check (user_id = auth.uid() and feedback is null);
drop policy if exists "Admin gives writing feedback" on public.writing_submissions;
create policy "Admin gives writing feedback" on public.writing_submissions
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admin deletes writing" on public.writing_submissions;
create policy "Admin deletes writing" on public.writing_submissions
  for delete to authenticated using (public.is_admin());

create table if not exists public.lesson_ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  stars integer not null check (stars between 1 and 5),
  created_at timestamptz not null default now(),
  unique (user_id, lesson_id)
);
alter table public.lesson_ratings enable row level security;
drop policy if exists "Students manage own ratings" on public.lesson_ratings;
create policy "Students manage own ratings" on public.lesson_ratings
  for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

create table if not exists public.suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('suggestion', 'complaint')),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
alter table public.suggestions enable row level security;
drop policy if exists "Students add and read own suggestions" on public.suggestions;
create policy "Students read own suggestions" on public.suggestions
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "Students add suggestions" on public.suggestions;
create policy "Students add suggestions" on public.suggestions
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "Admin deletes suggestions" on public.suggestions;
create policy "Admin deletes suggestions" on public.suggestions
  for delete to authenticated using (public.is_admin());

grant select, insert, update, delete on public.writing_submissions, public.lesson_ratings, public.suggestions to authenticated;
