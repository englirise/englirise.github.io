-- إشعارات web push: جدول اشتراكات المتصفحات.
-- مفتاح VAPID الخاص مش هنا ومش في الريبو — محفوظ عند الباني في /workspace/englirise-secrets/vapid.json
-- (خارج المشروع العام). المفتاح العام مدمج في js/web-push.js لأنه عام بطبيعته.

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  ua text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (endpoint)
);

alter table public.push_subscriptions enable row level security;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

drop policy if exists "own push rows" on public.push_subscriptions;
create policy "own push rows" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "admins read push rows" on public.push_subscriptions;
create policy "admins read push rows" on public.push_subscriptions for select to authenticated
  using (public.is_admin());
