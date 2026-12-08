-- Englirise: ملاحظات المدرس على الطالب (teacher notes per student)
-- ADDITIVE ONLY. Rollback: supabase_student_notes_rollback.sql
-- A private note the teacher keeps about a student. Students never see these:
-- every policy below is admin-only, and nothing existing is touched.

create table if not exists public.student_notes (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null,
  author_id uuid not null default auth.uid(),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists student_notes_student_idx
  on public.student_notes (student_id, created_at desc);

alter table public.student_notes enable row level security;
revoke all on table public.student_notes from public, anon;
grant select, insert, delete on table public.student_notes to authenticated;

drop policy if exists "Admins read student notes" on public.student_notes;
create policy "Admins read student notes"
  on public.student_notes for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins write student notes" on public.student_notes;
create policy "Admins write student notes"
  on public.student_notes for insert to authenticated
  with check (public.is_admin() and author_id = auth.uid());

drop policy if exists "Admins delete own student notes" on public.student_notes;
create policy "Admins delete own student notes"
  on public.student_notes for delete to authenticated
  using (public.is_admin() and author_id = auth.uid());
