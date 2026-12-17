-- قفل مرفقات الحصة (الملزمة PDF وغيره) على الدروس المقفولة.
-- نفس مبدأ قفل الفيديو في lesson_video: القرار على السيرفر مش في الصفحة،
-- فأي قراءة لجدول lesson_files من المتصفح بترجع صفر صفوف للدرس المقفول،
-- يعني الكارت مش بيظهر ولا حد يقدر يجيب رابط تحميل. الأدمن مستثنى،
-- والدروس اللي حالتها open (بعد كويز وتسميع اللي قبلها) زي ما هي.
drop policy if exists "Locked lessons hide their files" on public.lesson_files;
create policy "Locked lessons hide their files" on public.lesson_files
  as restrictive for select to authenticated
  using (public.is_admin() or public.my_lesson_state(lesson_id) = 'open');
