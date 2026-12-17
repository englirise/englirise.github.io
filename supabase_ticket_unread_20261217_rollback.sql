drop index if exists public.ticket_messages_student_unread_idx;
drop index if exists public.ticket_messages_admin_unread_idx;
alter table public.ticket_messages drop column if exists read_by_student_at;
alter table public.ticket_messages drop column if exists read_by_admin_at;
