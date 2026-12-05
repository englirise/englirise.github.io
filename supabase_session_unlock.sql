-- Englirise: session unlock (lessons open one after another after passing).
-- Additive only. Nothing changes for any course until the admin turns it on.
-- 1) per-course switch, OFF by default
-- 2) best score of each student's unit vocab test (pass mark 60% is applied in the page)
-- Rollback: supabase_session_unlock_rollback.sql

alter table public.courses add column if not exists gate_lessons boolean not null default false;

create table if not exists public.vocab_test_results (
  user_id uuid not null references auth.users(id) on delete cascade,
  grade text not null check (grade in ('grade10', 'grade11', 'grade12')),
  unit smallint not null check (unit between 1 and 6),
  score smallint not null check (score >= 0),
  total smallint not null check (total between 1 and 50),
  updated_at timestamptz not null default now(),
  primary key (user_id, grade, unit),
  check (score <= total)
);

alter table public.vocab_test_results enable row level security;
revoke all on public.vocab_test_results from anon, authenticated;
grant select on public.vocab_test_results to authenticated;

drop policy if exists "Students read own vocab test results" on public.vocab_test_results;
create policy "Students read own vocab test results"
on public.vocab_test_results for select to authenticated
using (user_id = auth.uid() or public.is_admin());

create or replace function public.record_vocab_test(p_unit smallint, p_score smallint, p_total smallint)
returns void
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user uuid := auth.uid();
  v_grade text;
begin
  if v_user is null then
    raise exception using errcode = '42501', message = 'auth_required';
  end if;
  select p.grade into v_grade from public.profiles p where p.id = v_user;
  if v_grade is null then
    raise exception using errcode = '42501', message = 'no_grade';
  end if;
  if p_unit is null or p_unit not between 1 and 6 or p_total is null or p_total not between 1 and 50
     or p_score is null or p_score < 0 or p_score > p_total then
    raise exception using errcode = '22023', message = 'bad_score';
  end if;
  insert into public.vocab_test_results (user_id, grade, unit, score, total, updated_at)
  values (v_user, v_grade, p_unit, p_score, p_total, now())
  on conflict (user_id, grade, unit)
  do update set
    score = case when excluded.score::numeric / excluded.total >= public.vocab_test_results.score::numeric / public.vocab_test_results.total
                 then excluded.score else public.vocab_test_results.score end,
    total = case when excluded.score::numeric / excluded.total >= public.vocab_test_results.score::numeric / public.vocab_test_results.total
                 then excluded.total else public.vocab_test_results.total end,
    updated_at = now();
end;
$function$;
revoke all on function public.record_vocab_test(smallint, smallint, smallint) from public, anon;
grant execute on function public.record_vocab_test(smallint, smallint, smallint) to authenticated;
