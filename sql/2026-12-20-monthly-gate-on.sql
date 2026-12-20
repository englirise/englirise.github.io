-- 3) تشغيل نظام الشهور على كورسات الصفوف: القفل بقى في الداتابيز (my_lesson_state
--    و exam_month_access_allowed) بدل ما يكون الشكل بس. الاشتراك الشهري بيفتح
--    وحدات شهره، والوصول الكامل للكورس (course_access) بيفضل يفتح كل حاجة.
update public.courses
set monthly_access_enabled = true
where grade in ('grade10', 'grade11', 'grade12');

select grade, monthly_access_enabled from public.courses order by grade;
