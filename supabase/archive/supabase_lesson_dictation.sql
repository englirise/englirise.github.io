-- Englirise: word dictation gate inside the lesson (إملاء كلمات الوحدة).
-- ADDITIVE ONLY: one new table, its own RLS policies, and one replaced points
-- function so a passed dictation earns points the same way a finished lesson does.
-- No existing table, column, row or policy is touched.
-- Rollback: supabase_lesson_dictation_rollback.sql
--
-- Words come from public.vocab_words for the lesson's own unit (keyed by grade
-- and unit), so the teacher keeps managing one word bank, not a second one.
-- The result row is written by the student's own browser: a dictation is practice,
-- like the lesson quiz, and the words are already readable by that student.

create table if not exists public.lesson_dictation_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  correct smallint not null check (correct >= 0),
  total smallint not null check (total between 1 and 30),
  pct smallint generated always as (
    case when total > 0 then round(correct * 100.0 / total)::smallint else 0 end
  ) stored,
  created_at timestamptz not null default now(),
  check (correct <= total)
);

create index if not exists lesson_dictation_results_user_idx
  on public.lesson_dictation_results (user_id, lesson_id);
create index if not exists lesson_dictation_results_lesson_idx
  on public.lesson_dictation_results (lesson_id);

alter table public.lesson_dictation_results enable row level security;
revoke all on public.lesson_dictation_results from anon, authenticated;
grant select, insert on public.lesson_dictation_results to authenticated;

-- A student reads and writes only their own rows; the teacher reads the same
-- students they can already read elsewhere (admins see every row).
drop policy if exists "Students read own dictation results" on public.lesson_dictation_results;
create policy "Students read own dictation results"
on public.lesson_dictation_results for select to authenticated
using (user_id = auth.uid() or public.is_admin());

-- Writing is limited to the caller's own row, on a lesson that student is
-- actually entitled to (same grade rule as the rest of the content).
drop policy if exists "Students write own dictation results" on public.lesson_dictation_results;
create policy "Students write own dictation results"
on public.lesson_dictation_results for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1
    from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = lesson_id
      and l.published = true
      and c.published = true
      and exists (
        select 1 from public.profiles p
        where p.id = auth.uid()
          and (
            (c.requires_code = false and c.grade = p.grade)
            or exists (
              select 1 from public.course_access ca
              where ca.user_id = auth.uid() and ca.course_id = c.id
            )
          )
      )
  )
);

-- Points: the same formula the student's card shows, plus 5 points for every
-- lesson whose dictation was passed (60% or more), counted once per lesson so a
-- student cannot farm the same lesson. Everything else is unchanged.
create or replace function public.student_points(p_uid uuid)
returns int language sql stable security definer set search_path = public as $$
  select coalesce((
    select count(*) * 10 from public.lesson_progress where user_id = p_uid
  ), 0)
  + coalesce((
    select count(*) * 20 + coalesce(sum(case when total > 0 then round(score * 30.0 / total) else 0 end), 0)
    from public.exam_results where user_id = p_uid
  ), 0)
  + coalesce((
    select sum(floor(minutes / 5.0)) from public.study_sessions where user_id = p_uid
  ), 0)::int
  + coalesce((
    select count(distinct lesson_id) * 5
    from public.lesson_dictation_results
    where user_id = p_uid and pct >= 60
  ), 0)::int;
$$;
revoke all on function public.student_points(uuid) from public, anon;
