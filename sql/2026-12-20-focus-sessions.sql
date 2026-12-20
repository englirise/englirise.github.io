-- جلسات المذاكرة (مؤقت 25 دقيقة في وضع المذاكرة الهادي)
create table if not exists public.focus_sessions(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  minutes int not null default 0,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists focus_sessions_user_day on public.focus_sessions (user_id, started_at desc);
alter table public.focus_sessions enable row level security;
drop policy if exists focus_sessions_ins on public.focus_sessions;
create policy focus_sessions_ins on public.focus_sessions for insert to authenticated with check (user_id = auth.uid());
drop policy if exists focus_sessions_sel on public.focus_sessions;
create policy focus_sessions_sel on public.focus_sessions for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.admins a where a.user_id = auth.uid()));
grant select, insert on public.focus_sessions to authenticated;

-- صلاحية كاملة للأدمن على الجلسات (بموافقة كريم، 20 ديسمبر)
drop policy if exists focus_sessions_adm_all on public.focus_sessions;
create policy focus_sessions_adm_all on public.focus_sessions for all to authenticated
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admins a where a.user_id = auth.uid()));
