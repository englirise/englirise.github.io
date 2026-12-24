-- Englirise: past-paper models with auto-marking (نماذج امتحانات السنين).
-- Additive migration on top of supabase_set6.sql (past_papers) and the exam tables.
-- Keeps every existing past_papers row: rows with paper_set_id null stay usable
-- by the old practice/mock-exam tools. Safe to run twice.

-- 1) A model (نموذج) = one real paper: grade + year + session + duration.
create table if not exists public.past_paper_sets (
  id uuid primary key default gen_random_uuid(),
  grade text not null check (grade in ('grade10','grade11','grade12')),
  year smallint not null check (year between 2000 and 2100),
  session text not null default 'first' check (session in ('first','second','mock','other')),
  title text check (title is null or char_length(btrim(title)) between 1 and 120),
  duration_minutes smallint check (duration_minutes between 5 and 300),
  published boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.past_paper_sets enable row level security;
revoke all on public.past_paper_sets from anon;
grant select, insert, update, delete on public.past_paper_sets to authenticated;

drop policy if exists "Read published paper sets" on public.past_paper_sets;
create policy "Read published paper sets" on public.past_paper_sets for select to authenticated
  using (public.is_admin() or (published and grade = (select p.grade::text from public.profiles p where p.id = auth.uid())));
drop policy if exists "Admin paper sets" on public.past_paper_sets;
create policy "Admin paper sets" on public.past_paper_sets for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 2) Questions get a place inside a model, an order and an explanation.
alter table public.past_papers
  add column if not exists paper_set_id uuid references public.past_paper_sets(id) on delete cascade,
  add column if not exists position smallint,
  add column if not exists explanation text check (explanation is null or char_length(btrim(explanation)) between 1 and 1000);

create index if not exists past_papers_set_position_idx
  on public.past_papers (paper_set_id, position) where paper_set_id is not null;

-- 3) One row per finished attempt (own rows only; the teacher can read all).
create table if not exists public.past_paper_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  paper_set_id uuid not null references public.past_paper_sets(id) on delete cascade,
  correct integer not null check (correct >= 0),
  total integer not null check (total > 0),
  seconds integer check (seconds is null or seconds between 0 and 40000),
  answers jsonb,
  created_at timestamptz not null default now(),
  check (correct <= total)
);
create index if not exists past_paper_attempts_user_idx
  on public.past_paper_attempts (user_id, created_at desc);
create index if not exists past_paper_attempts_set_idx
  on public.past_paper_attempts (paper_set_id, created_at desc);

alter table public.past_paper_attempts enable row level security;
revoke all on public.past_paper_attempts from anon;
grant select on public.past_paper_attempts to authenticated;
drop policy if exists "Read own paper attempts" on public.past_paper_attempts;
create policy "Read own paper attempts" on public.past_paper_attempts for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- 4) Marking happens on the server, so the stored score is the real one and the
--    student gets the review (right answer + explanation) in the same call.
create or replace function public.grade_past_paper(p_set uuid, p_answers jsonb, p_seconds integer default null)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_uid uuid := auth.uid();
  v_grade text;
  v_total integer;
  v_correct integer;
  v_rows jsonb;
  v_secs integer;
begin
  if v_uid is null then
    raise exception using errcode = '42501', message = 'login_required';
  end if;
  select p.grade::text into v_grade from public.profiles p where p.id = v_uid;
  if not exists (
    select 1 from public.past_paper_sets s
    where s.id = p_set and s.published and s.grade = v_grade
  ) then
    raise exception using errcode = '42501', message = 'paper_not_available';
  end if;

  with q as (
    select pp.id, pp.position, pp.correct_index, pp.explanation,
           case when (p_answers ->> pp.id::text) ~ '^[0-9]{1,2}$'
                then (p_answers ->> pp.id::text)::int else -1 end as chosen
    from public.past_papers pp
    where pp.paper_set_id = p_set
  )
  select count(*),
         count(*) filter (where chosen = correct_index),
         jsonb_agg(jsonb_build_object(
           'id', id, 'position', position, 'chosen', chosen,
           'correct_index', correct_index, 'is_correct', chosen = correct_index,
           'explanation', explanation) order by position nulls last)
    into v_total, v_correct, v_rows
    from q;

  if v_total = 0 then
    raise exception using errcode = 'P0001', message = 'paper_empty';
  end if;

  v_secs := case when p_seconds is null then null else greatest(0, least(p_seconds, 40000)) end;

  insert into public.past_paper_attempts (user_id, paper_set_id, correct, total, seconds, answers)
  values (v_uid, p_set, v_correct, v_total, v_secs, coalesce(p_answers, '{}'::jsonb));

  return jsonb_build_object('ok', true, 'correct', v_correct, 'total', v_total,
                            'seconds', v_secs, 'questions', coalesce(v_rows, '[]'::jsonb));
end;
$function$;

revoke all on function public.grade_past_paper(uuid, jsonb, integer) from public, anon;
grant execute on function public.grade_past_paper(uuid, jsonb, integer) to authenticated;
