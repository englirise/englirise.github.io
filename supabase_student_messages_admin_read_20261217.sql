-- حالة قراءة على الرسايل المباشرة (student_messages).
-- ملاحظة (17 ديسمبر، بعد النشر): الرقم اللي على «الرسائل» في اللوحة بقى بيعد
-- الرسايل اللي الطلبة لسه مقروهاش (read_at is null)، لأن ده الرقم اللي ليه معنى.
-- العمود admin_read_at اتساب موجود ومش مستخدم دلوقتي (ممكن يبقى «شافها المدرس»
-- بعدين)، وملف الرجوع بيشيله.

alter table public.student_messages
  add column if not exists admin_read_at timestamptz;

comment on column public.student_messages.admin_read_at is
  'وقت ما المدرس فتح شاشة «الرسائل» بعد ما الرسالة دي كانت موجودة (null = لسه ما شافهاش)';

create index if not exists student_messages_admin_unread_idx
  on public.student_messages (created_at desc)
  where admin_read_at is null;

-- سياسة الأدمن الموجودة ("Admins manage student messages" = ALL لـ is_admin())
-- بتغطي التحديث ده، فمفيش سياسة جديدة محتاجة.
