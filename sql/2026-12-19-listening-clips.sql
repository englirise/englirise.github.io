-- دروس الاستماع (60 درس) كانت في ملف جافاسكريبت متولّد (js/listening-data.js)،
-- يعني مش قابلة للتعديل من لوحة التحكم. الجدول ده بيخلي كريم يعدّل العنوان والمستوى
-- والترتيب والإظهار من اللوحة. الصفحة لسه بتقرا الملف القديم لحد ما ننقلها.
-- مفيش قراءة عامة على الجدول لسه: الأدمن بس (القراءة للطلبة بتتفتح في خطوة النقل).
create table if not exists public.listening_clips (
  id uuid primary key default gen_random_uuid(),
  ext_id integer not null unique,
  title text not null,
  level integer,
  position integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.listening_clips enable row level security;

drop policy if exists "Admins manage listening clips" on public.listening_clips;
create policy "Admins manage listening clips"
on public.listening_clips for all to authenticated
using (public.is_admin()) with check (public.is_admin());
