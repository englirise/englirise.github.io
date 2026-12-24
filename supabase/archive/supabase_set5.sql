-- Englirise set 5: student profile, canned replies, notification opt-in, picture vocab, scheduled publishing,
-- weekly challenge, exam-mistake lesson links, testimonials, referrals.
-- Run once in Supabase SQL Editor. Safe to run twice. Every table has RLS; privileges go to authenticated only (never anon).

-- 8) Student profile (emoji avatar + goal). Owner reads/writes own row; admin reads all.
create table if not exists public.student_profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  avatar text check (avatar is null or char_length(avatar) <= 8),
  goal text check (goal is null or char_length(goal) <= 200),
  updated_at timestamptz not null default now()
);
alter table public.student_profiles enable row level security;
revoke all on public.student_profiles from anon;
grant select, insert, update, delete on public.student_profiles to authenticated;
drop policy if exists "Own student profile" on public.student_profiles;
create policy "Own student profile" on public.student_profiles for all to authenticated
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());

-- 9) Canned replies for the teacher (admin only).
create table if not exists public.canned_replies (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
alter table public.canned_replies enable row level security;
revoke all on public.canned_replies from anon;
grant select, insert, update, delete on public.canned_replies to authenticated;
drop policy if exists "Admin canned replies" on public.canned_replies;
create policy "Admin canned replies" on public.canned_replies for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 1) Notification opt-in (the student decides). Stores only the choice and a last-seen time.
create table if not exists public.notify_prefs (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  last_seen timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.notify_prefs enable row level security;
revoke all on public.notify_prefs from anon;
grant select, insert, update, delete on public.notify_prefs to authenticated;
drop policy if exists "Own notify prefs" on public.notify_prefs;
create policy "Own notify prefs" on public.notify_prefs for all to authenticated
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());

-- 4) Picture vocab cards: optional emoji or https image per word (admin sets it; admin policy already exists).
alter table public.vocab_words add column if not exists emoji text check (emoji is null or char_length(emoji) <= 8);
alter table public.vocab_words add column if not exists image_url text check (image_url is null or (image_url ~ '^https://' and char_length(image_url) <= 500));

-- 10) Scheduled publishing for lessons and assignments.
alter table public.lessons add column if not exists publish_at timestamptz;
alter table public.assignments add column if not exists publish_at timestamptz;
create or replace function public.publish_due()
returns integer language plpgsql security definer set search_path = public, pg_temp as $f$
declare a int; b int;
begin
  if auth.uid() is null then return 0; end if;
  update public.lessons set published = true, publish_at = null where published = false and publish_at is not null and publish_at <= now();
  get diagnostics a = row_count;
  update public.assignments set published = true, publish_at = null where published = false and publish_at is not null and publish_at <= now();
  get diagnostics b = row_count;
  return a + b;
end $f$;
revoke all on function public.publish_due() from public, anon;
grant execute on function public.publish_due() to authenticated;

-- 6) Link an exam question to a review lesson (admin sets; students read the mapping only).
create table if not exists public.question_lesson_links (
  question_id uuid primary key references public.exam_questions(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.question_lesson_links enable row level security;
revoke all on public.question_lesson_links from anon;
grant select, insert, update, delete on public.question_lesson_links to authenticated;
drop policy if exists "Read links" on public.question_lesson_links;
create policy "Read links" on public.question_lesson_links for select to authenticated using (true);
drop policy if exists "Admin manage links" on public.question_lesson_links;
create policy "Admin manage links" on public.question_lesson_links for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- The student's own wrong answers with their review lesson (own rows only).
create or replace function public.my_exam_mistakes()
returns table (question_id uuid, question text, lesson_id uuid, lesson_title text, wrong_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $f$
  select q.id, q.question, l.id, l.title, max(a.created_at)
  from public.exam_attempt_answers a
  join public.exam_questions q on q.id = a.question_id
  left join public.question_lesson_links k on k.question_id = q.id
  left join public.lessons l on l.id = k.lesson_id and l.published = true
  where a.user_id = auth.uid() and a.is_correct = false
  group by q.id, q.question, l.id, l.title
  order by max(a.created_at) desc
  limit 40;
$f$;
revoke all on function public.my_exam_mistakes() from public, anon;
grant execute on function public.my_exam_mistakes() to authenticated;

-- 5) Weekly challenge among students of the same grade. First name + points only, honours the leaderboard opt-out.
create or replace function public.weekly_challenge_board()
returns table (rnk int, first_name text, points int, is_me boolean)
language sql stable security definer set search_path = public, pg_temp as $f$
  with me as (select grade from public.profiles where id = auth.uid()),
  pts as (
    select p.id as uid,
      (select count(*) from public.lesson_progress lp where lp.user_id = p.id and lp.completed_at >= date_trunc('week', now())) * 10
      + (select count(*) from public.exam_results r where r.user_id = p.id and r.created_at >= date_trunc('week', now())) * 20
      + (select count(*) from public.daily_challenge_results d where d.user_id = p.id and d.correct and d.day >= date_trunc('week', now())::date) * 5 as pt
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
revoke all on function public.weekly_challenge_board() from public, anon;
grant execute on function public.weekly_challenge_board() to authenticated;

-- 17) Testimonials: admin-entered text only. Admin must confirm the student/parent agreed. No photos, no automatic names.
create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  author_label text not null check (char_length(btrim(author_label)) between 1 and 60),
  body text not null check (char_length(btrim(body)) between 1 and 500),
  result_text text check (result_text is null or char_length(result_text) <= 100),
  consent_confirmed boolean not null default false check (consent_confirmed),
  published boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.testimonials enable row level security;
revoke all on public.testimonials from anon;
grant select, insert, update, delete on public.testimonials to authenticated;
drop policy if exists "Read published testimonials" on public.testimonials;
create policy "Read published testimonials" on public.testimonials for select to authenticated using (published or public.is_admin());
drop policy if exists "Admin manage testimonials" on public.testimonials;
create policy "Admin manage testimonials" on public.testimonials for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 20) Referrals: each student has a code; a new student can redeem one code once. 50 points to the inviter.
create table if not exists public.referral_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique
);
create table if not exists public.referrals (
  referred_id uuid primary key references auth.users(id) on delete cascade,
  referrer_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (referred_id <> referrer_id)
);
alter table public.referral_codes enable row level security;
alter table public.referrals enable row level security;
revoke all on public.referral_codes, public.referrals from anon;
grant select on public.referral_codes, public.referrals to authenticated;
drop policy if exists "Own code" on public.referral_codes;
create policy "Own code" on public.referral_codes for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "Own referrals" on public.referrals;
create policy "Own referrals" on public.referrals for select to authenticated
  using (referrer_id = auth.uid() or referred_id = auth.uid() or public.is_admin());

create or replace function public.my_referral()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $f$
declare v_uid uuid := auth.uid(); v_code text; v_n int; v_used boolean;
begin
  if v_uid is null then raise exception using errcode='42501', message='login_required'; end if;
  select code into v_code from public.referral_codes where user_id = v_uid;
  if v_code is null then
    loop
      v_code := upper(substr(md5(random()::text || clock_timestamp()::text || v_uid::text), 1, 6));
      begin
        insert into public.referral_codes(user_id, code) values (v_uid, v_code);
        exit;
      exception when unique_violation then
        if exists (select 1 from public.referral_codes where user_id = v_uid) then
          select code into v_code from public.referral_codes where user_id = v_uid; exit;
        end if;
      end;
    end loop;
  end if;
  select count(*) into v_n from public.referrals where referrer_id = v_uid;
  select exists(select 1 from public.referrals where referred_id = v_uid) into v_used;
  return jsonb_build_object('code', v_code, 'invited', v_n, 'points', v_n * 50, 'used_code', v_used);
end $f$;
revoke all on function public.my_referral() from public, anon;
grant execute on function public.my_referral() to authenticated;

create or replace function public.redeem_referral(p_code text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $f$
declare v_uid uuid := auth.uid(); v_ref uuid;
begin
  if v_uid is null then raise exception using errcode='42501', message='login_required'; end if;
  select user_id into v_ref from public.referral_codes where code = upper(btrim(p_code));
  if v_ref is null or v_ref = v_uid then return false; end if;
  insert into public.referrals(referred_id, referrer_id) values (v_uid, v_ref) on conflict do nothing;
  return found;
end $f$;
revoke all on function public.redeem_referral(text) from public, anon;
grant execute on function public.redeem_referral(text) to authenticated;
