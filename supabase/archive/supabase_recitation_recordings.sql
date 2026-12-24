-- تسجيلات التسميع الصوتية للطلبة.
-- الملفات في bucket خاص voice-recordings (فولدر لكل طالب)، وده الجدول اللي بيربطها بالدرس والطالب.
create table if not exists public.recitation_recordings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid,
  word text,
  storage_path text not null,
  seconds int,
  created_at timestamptz not null default now()
);
create index if not exists recitation_recordings_user_idx on public.recitation_recordings(user_id, created_at desc);
alter table public.recitation_recordings enable row level security;
grant select, insert, delete on public.recitation_recordings to authenticated;

drop policy if exists "student own recitation" on public.recitation_recordings;
create policy "student own recitation" on public.recitation_recordings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "admin recitation" on public.recitation_recordings;
create policy "admin recitation" on public.recitation_recordings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
