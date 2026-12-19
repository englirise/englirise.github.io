-- «مقروء» بتاع جرس التنبيهات بقى على الحساب مش في المتصفح:
-- صف واحد لكل طالب فيه آخر وقت شاف فيه التنبيهات، فأي درس/امتحان أحدث منه = جديد.
create table if not exists public.notification_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.notification_state enable row level security;

drop policy if exists "own notification state read" on public.notification_state;
create policy "own notification state read" on public.notification_state
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "own notification state insert" on public.notification_state;
create policy "own notification state insert" on public.notification_state
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "own notification state update" on public.notification_state;
create policy "own notification state update" on public.notification_state
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update on public.notification_state to authenticated;
