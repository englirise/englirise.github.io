-- رجوع التغيير: نشيل عمود القراءة والايندكس
drop index if exists public.student_messages_admin_unread_idx;
alter table public.student_messages drop column if exists admin_read_at;
