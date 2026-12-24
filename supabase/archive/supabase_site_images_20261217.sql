-- صور الموقع اللي المستر بيغيّرها بنفسه من لوحة التحكم (البانر + صورته)
-- 2026-12-17. الملفات نفسها بتتخزن في bucket course-covers (عام للقراءة،
-- والكتابة للأدمن بس) بأسماء ثابتة: site-banner.jpg و site-teacher.jpg —
-- فالرفع الجديد بيستبدل القديم، مفيش ملفات بتتراكم.
-- الجدول ده بس بيسجّل الرابط اللي الصفحة الرئيسية تقراه.
-- Rollback: supabase_site_images_20261217_rollback.sql
create table if not exists public.site_images (
  key text primary key,
  url text not null,
  updated_at timestamptz not null default now()
);

alter table public.site_images enable row level security;

drop policy if exists "Anyone can read site images" on public.site_images;
create policy "Anyone can read site images" on public.site_images
  for select using (true);

drop policy if exists "Admins manage site images" on public.site_images;
create policy "Admins manage site images" on public.site_images
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.site_images to anon, authenticated;
-- RLS بيمنع/يسمح الصفوف، لكن الصلاحية على الجدول نفسه لازم تتدي كمان
grant insert, update, delete on public.site_images to authenticated;
