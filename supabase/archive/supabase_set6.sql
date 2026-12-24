-- Englirise set 6: past-paper bank (structure only), mock results, lesson tips, saved words, writing prompts,
-- student flashcards, moderated study room, support tickets, monthly board.
-- Run once in Supabase SQL Editor. Safe to run twice. Every table has RLS. Privileges go to authenticated only (never anon).

-- 2) Past-paper bank. Structure + admin entry only. The teacher types the questions. Practice use, so students may read answers.
create table if not exists public.past_papers (
  id uuid primary key default gen_random_uuid(),
  grade text not null check (grade in ('grade10','grade11','grade12')),
  year smallint not null check (year between 2000 and 2100),
  unit smallint check (unit between 1 and 6),
  question text not null check (char_length(btrim(question)) between 1 and 1200),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 6),
  correct_index integer not null check (correct_index >= 0),
  source_note text check (source_note is null or char_length(source_note) <= 200),
  created_at timestamptz not null default now(),
  check (correct_index < jsonb_array_length(options))
);
alter table public.past_papers enable row level security;
revoke all on public.past_papers from anon;
grant select, insert, update, delete on public.past_papers to authenticated;
drop policy if exists "Read past papers" on public.past_papers;
create policy "Read past papers" on public.past_papers for select to authenticated
  using (public.is_admin() or grade = (select p.grade from public.profiles p where p.id = auth.uid()));
drop policy if exists "Admin past papers" on public.past_papers;
create policy "Admin past papers" on public.past_papers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 3, 15) Mock exam results (own rows).
create table if not exists public.mock_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  correct integer not null check (correct >= 0),
  total integer not null check (total > 0),
  seconds integer check (seconds is null or seconds between 0 and 20000),
  created_at timestamptz not null default now()
);
alter table public.mock_results enable row level security;
revoke all on public.mock_results from anon;
grant select, insert, delete on public.mock_results to authenticated;
drop policy if exists "Own mock results" on public.mock_results;
create policy "Own mock results" on public.mock_results for all to authenticated
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid());

-- 4) Common-mistake notes per lesson (teacher writes, students read).
create table if not exists public.lesson_tips (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
alter table public.lesson_tips enable row level security;
revoke all on public.lesson_tips from anon;
grant select, insert, update, delete on public.lesson_tips to authenticated;
drop policy if exists "Read lesson tips" on public.lesson_tips;
create policy "Read lesson tips" on public.lesson_tips for select to authenticated using (true);
drop policy if exists "Admin lesson tips" on public.lesson_tips;
create policy "Admin lesson tips" on public.lesson_tips for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 5) Saved dictionary words (own rows).
create table if not exists public.saved_words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  word text not null check (char_length(btrim(word)) between 1 and 80),
  meaning text not null check (char_length(btrim(meaning)) between 1 and 400),
  created_at timestamptz not null default now()
);
alter table public.saved_words enable row level security;
revoke all on public.saved_words from anon;
grant select, insert, delete on public.saved_words to authenticated;
drop policy if exists "Own saved words" on public.saved_words;
create policy "Own saved words" on public.saved_words for all to authenticated
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid());

-- 7) Weekly writing prompts (teacher writes per grade).
create table if not exists public.writing_prompts (
  id uuid primary key default gen_random_uuid(),
  grade text not null check (grade in ('grade10','grade11','grade12')),
  prompt text not null check (char_length(btrim(prompt)) between 1 and 500),
  created_at timestamptz not null default now()
);
alter table public.writing_prompts enable row level security;
revoke all on public.writing_prompts from anon;
grant select, insert, update, delete on public.writing_prompts to authenticated;
drop policy if exists "Read writing prompts" on public.writing_prompts;
create policy "Read writing prompts" on public.writing_prompts for select to authenticated
  using (public.is_admin() or grade = (select p.grade from public.profiles p where p.id = auth.uid()));
drop policy if exists "Admin writing prompts" on public.writing_prompts;
create policy "Admin writing prompts" on public.writing_prompts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 12) Student-made flashcards (own rows), simple spaced review.
create table if not exists public.my_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete set null,
  front text not null check (char_length(btrim(front)) between 1 and 200),
  back text not null check (char_length(btrim(back)) between 1 and 400),
  box smallint not null default 1 check (box between 1 and 5),
  due_on date not null default current_date,
  created_at timestamptz not null default now()
);
alter table public.my_cards enable row level security;
revoke all on public.my_cards from anon;
grant select, insert, update, delete on public.my_cards to authenticated;
drop policy if exists "Own cards" on public.my_cards;
create policy "Own cards" on public.my_cards for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 8) Study room: admin-moderated, same grade only, first names only, no private chat.
create table if not exists public.study_room_posts (
  id uuid primary key default gen_random_uuid(),
  grade text not null check (grade in ('grade10','grade11','grade12')),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 300),
  created_at timestamptz not null default now()
);
create index if not exists study_room_posts_grade_idx on public.study_room_posts (grade, created_at desc);
alter table public.study_room_posts enable row level security;
revoke all on public.study_room_posts from anon;
grant select, delete on public.study_room_posts to authenticated;
drop policy if exists "Admin room posts" on public.study_room_posts;
create policy "Admin room posts" on public.study_room_posts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create table if not exists public.study_room_reports (
  post_id uuid not null references public.study_room_posts(id) on delete cascade,
  reporter uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, reporter)
);
alter table public.study_room_reports enable row level security;
revoke all on public.study_room_reports from anon;
grant select, delete on public.study_room_reports to authenticated;
drop policy if exists "Admin room reports" on public.study_room_reports;
create policy "Admin room reports" on public.study_room_reports for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create or replace function public.room_feed()
returns table (id uuid, first_name text, body text, created_at timestamptz, is_mine boolean)
language sql stable security definer set search_path = public, pg_temp as $f$
  select s.id, coalesce(nullif(split_part(btrim(p.full_name), ' ', 1), ''), 'طالب'), s.body, s.created_at, (s.user_id = auth.uid())
  from public.study_room_posts s join public.profiles p on p.id = s.user_id
  where s.grade = (select grade from public.profiles where id = auth.uid())
  order by s.created_at desc limit 40;
$f$;
revoke all on function public.room_feed() from public, anon;
grant execute on function public.room_feed() to authenticated;

create or replace function public.room_post(p_body text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $f$
declare g text; b text := btrim(coalesce(p_body, ''));
begin
  select grade into g from public.profiles where id = auth.uid();
  if g is null then raise exception 'not a student'; end if;
  if char_length(b) < 1 or char_length(b) > 300 then raise exception 'bad length'; end if;
  if b ~* '(https?://|www\.|\.com|[0-9]{8,}|@[a-z0-9_]{3,})' then raise exception 'no links or phone numbers'; end if;
  if exists (select 1 from public.study_room_posts where user_id = auth.uid() and created_at > now() - interval '10 seconds') then raise exception 'slow down'; end if;
  insert into public.study_room_posts (grade, user_id, body) values (g, auth.uid(), b);
  return true;
end $f$;
revoke all on function public.room_post(text) from public, anon;
grant execute on function public.room_post(text) to authenticated;

create or replace function public.room_report(p_id uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $f$
begin
  if not exists (select 1 from public.study_room_posts s where s.id = p_id and s.grade = (select grade from public.profiles where id = auth.uid())) then return false; end if;
  insert into public.study_room_reports (post_id, reporter) values (p_id, auth.uid()) on conflict do nothing;
  return true;
end $f$;
revoke all on function public.room_report(uuid) from public, anon;
grant execute on function public.room_report(uuid) to authenticated;

create or replace function public.room_delete_mine(p_id uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $f$
begin
  delete from public.study_room_posts where id = p_id and user_id = auth.uid();
  return found;
end $f$;
revoke all on function public.room_delete_mine(uuid) from public, anon;
grant execute on function public.room_delete_mine(uuid) to authenticated;

-- 17) Support tickets: student and teacher (admin) only.
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject text not null check (char_length(btrim(subject)) between 1 and 120),
  status text not null default 'open' check (status in ('open','solved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.tickets enable row level security;
revoke all on public.tickets from anon;
grant select, insert, update on public.tickets to authenticated;
drop policy if exists "Ticket read" on public.tickets;
create policy "Ticket read" on public.tickets for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "Ticket create" on public.tickets;
create policy "Ticket create" on public.tickets for insert to authenticated with check (user_id = auth.uid() and status = 'open');
drop policy if exists "Ticket admin update" on public.tickets;
create policy "Ticket admin update" on public.tickets for update to authenticated using (public.is_admin()) with check (public.is_admin());

create table if not exists public.ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  sender text not null check (sender in ('student','teacher')),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
alter table public.ticket_messages enable row level security;
revoke all on public.ticket_messages from anon;
grant select, insert on public.ticket_messages to authenticated;
drop policy if exists "Ticket msg read" on public.ticket_messages;
create policy "Ticket msg read" on public.ticket_messages for select to authenticated
  using (public.is_admin() or exists (select 1 from public.tickets t where t.id = ticket_id and t.user_id = auth.uid()));
drop policy if exists "Ticket msg student" on public.ticket_messages;
create policy "Ticket msg student" on public.ticket_messages for insert to authenticated
  with check (sender = 'student' and exists (select 1 from public.tickets t where t.id = ticket_id and t.user_id = auth.uid() and t.status = 'open'));
drop policy if exists "Ticket msg teacher" on public.ticket_messages;
create policy "Ticket msg teacher" on public.ticket_messages for insert to authenticated
  with check (sender = 'teacher' and public.is_admin());

-- 20) Monthly board: first name + points, same grade, honours the leaderboard opt-out.
create or replace function public.monthly_board()
returns table (rnk int, first_name text, points int, is_me boolean)
language sql stable security definer set search_path = public, pg_temp as $f$
  with me as (select grade from public.profiles where id = auth.uid()),
  pts as (
    select p.id as uid,
      (select count(*) from public.lesson_progress lp where lp.user_id = p.id and lp.completed_at >= date_trunc('month', now())) * 10
      + (select count(*) from public.exam_results r where r.user_id = p.id and r.created_at >= date_trunc('month', now())) * 20
      + (select count(*) from public.daily_challenge_results d where d.user_id = p.id and d.correct and d.day >= date_trunc('month', now())::date) * 5 as pt
    from public.profiles p
    where p.grade = (select grade from me) and (select grade from me) is not null
      and not exists (select 1 from public.leaderboard_optout o where o.student_id = p.id)
      and not exists (select 1 from public.admins ad where ad.user_id = p.id)
  )
  select (row_number() over (order by pt desc, uid))::int, coalesce(nullif(split_part(btrim(pr.full_name), ' ', 1), ''), 'طالب'), pt::int, (uid = auth.uid())
  from pts join public.profiles pr on pr.id = pts.uid
  where pt > 0
  order by pt desc, uid
  limit 10;
$f$;
revoke all on function public.monthly_board() from public, anon;
grant execute on function public.monthly_board() to authenticated;
