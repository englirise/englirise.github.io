-- إعدادات التسميع لكل درس: تشغيل/إيقاف، عدد الأسئلة، وقت لكل سؤال، والنطق الصوتي
create table if not exists public.recitation_settings (
  lesson_id uuid primary key references public.lessons(id) on delete cascade,
  enabled boolean not null default true,
  question_count int,
  seconds_per_question int,
  voice_required boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.recitation_settings enable row level security;

drop policy if exists recitation_settings_read on public.recitation_settings;
create policy recitation_settings_read on public.recitation_settings for select using (true);

drop policy if exists recitation_settings_admin on public.recitation_settings;
create policy recitation_settings_admin on public.recitation_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.recitation_settings to anon, authenticated;
grant insert, update, delete on public.recitation_settings to authenticated;
