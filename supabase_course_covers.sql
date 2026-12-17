-- صور غلاف الكورسات (بطاقات الصفحة الرئيسية)
-- اتطبّق على السيرفر فعلًا. الملف ده للسجل عشان أي نسخة جديدة من الداتابيز تبقى زيها.

-- 1) عمود الصورة على الكورس
alter table public.courses add column if not exists cover_url text;

-- 2) مخزن الصور: عام للقراءة (الصور تظهر لزائر مش مسجّل)، والكتابة للأدمن بس
insert into storage.buckets (id, name, public)
values ('course-covers', 'course-covers', true)
on conflict (id) do update set public = true;

drop policy if exists "Anyone can read course covers" on storage.objects;
create policy "Anyone can read course covers" on storage.objects
  for select using (bucket_id = 'course-covers');

drop policy if exists "Admins manage course covers" on storage.objects;
create policy "Admins manage course covers" on storage.objects
  for all to authenticated
  using (bucket_id = 'course-covers' and public.is_admin())
  with check (bucket_id = 'course-covers' and public.is_admin());

-- 3) الزائر لازم يقدر يقرا الكورسات المنشورة عشان الصورة توصل له
--    (السياسة "Public read published courses" كانت موجودة، بس الـgrant كان ناقص،
--     فكان أي زائر بياخد permission denied على جدول courses)
grant select on public.courses to anon;
