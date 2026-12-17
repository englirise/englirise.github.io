-- حالة «مقروء» لكل رسالة تذكرة، للطالب والمدرس كل على حدة، عشان تبقى فيه
-- شارة «جديد» في اللوحة وعند الطالب. مفيش أي جدول جديد.
-- Rollback: supabase_ticket_unread_20261217_rollback.sql

alter table public.ticket_messages
  add column if not exists read_by_admin_at timestamptz,
  add column if not exists read_by_student_at timestamptz;

-- فهارس خفيفة على الأعمدة الجديدة (البحث بيتم على التذاكر المفتوحة بس).
create index if not exists ticket_messages_admin_unread_idx
  on public.ticket_messages (ticket_id) where read_by_admin_at is null;
create index if not exists ticket_messages_student_unread_idx
  on public.ticket_messages (ticket_id) where read_by_student_at is null;

-- سياسات تحديث: كل طرف بيعلّم «مقروء» على الرسايل اللي تخصه بس.
drop policy if exists tm_update_admin on public.ticket_messages;
create policy tm_update_admin on public.ticket_messages
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists tm_update_student on public.ticket_messages;
create policy tm_update_student on public.ticket_messages
  for update using (
    exists (select 1 from public.tickets t where t.id = ticket_id and t.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.tickets t where t.id = ticket_id and t.user_id = auth.uid())
  );

grant update on public.ticket_messages to authenticated;
