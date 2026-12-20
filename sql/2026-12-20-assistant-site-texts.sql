-- المساعد يقدر يعدّل «نصوص الموقع» و«صور الموقع» (منطقة الدروس) من غير ما يلمس
-- أي إعدادات تانية في site_images زي الشات أو فيديوهات خطة الأسبوع.
-- المفاتيح المسموحة: text.* (نصوص الموقع) و teacher/logo (صور الموقع).

drop policy if exists "Assistants manage site texts" on public.site_images;
create policy "Assistants manage site texts" on public.site_images
  for all to authenticated
  using (public.has_area('lessons') and (key like 'text.%' or key in ('teacher','logo')))
  with check (public.has_area('lessons') and (key like 'text.%' or key in ('teacher','logo')));

-- رفع صورة المستر واللوجو على الستوريج (مسارات ثابتة في course-covers)
drop policy if exists "Assistants upload site branding" on storage.objects;
create policy "Assistants upload site branding" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'course-covers' and name in ('site-teacher.jpg','site-logo.png') and public.has_area('lessons'));

drop policy if exists "Assistants replace site branding" on storage.objects;
create policy "Assistants replace site branding" on storage.objects
  for update to authenticated
  using (bucket_id = 'course-covers' and name in ('site-teacher.jpg','site-logo.png') and public.has_area('lessons'))
  with check (bucket_id = 'course-covers' and name in ('site-teacher.jpg','site-logo.png') and public.has_area('lessons'));
