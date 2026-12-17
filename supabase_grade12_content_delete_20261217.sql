-- مسح محتوى تالتة ثانوي (تجربة) — 2026-12-17، بموافقة صاحب الحساب
--
-- اللي بيتمسح: دروس الكورس 344ff810 (18)، ملفاتها (18)، أسئلة تدريباتها (140)،
-- امتحانات الصف (7) وأسئلتها وإجاباتها، بنك أسئلة الصف (96)، الواجبات (6).
-- صف الكورس نفسه بيفضل موجود وفاضي.
--
-- اللي مش بيتمسح:
--   • أي ملف في الاستوريج (lesson-files) — بيفضل نسخة احتياطية.
--   • أي حاجة في أولى أو تانية ثانوي.
--
-- نتايج ومحاولات تالتة ثانوي بتتمسح كمان (بموافقة صاحب الحساب، 2026-12-17).
--
-- نسخة احتياطية كاملة قبل المسح: supabase/backups/grade12-20261217/
-- رجوع: supabase_grade12_content_delete_20261217_rollback.sql
begin;

-- 1) نتايج ومحاولات الصف، وبعدها الامتحانات نفسها (أسئلتها وإجاباتها بتنزل معاها)
delete from public.exam_results
 where exam_id in (select id from public.exams where grade = 'grade12');
delete from public.exam_attempts
 where exam_id in (select id from public.exams where grade = 'grade12');
delete from public.exams where grade = 'grade12';

-- 2) بنك أسئلة الصف
delete from public.exam_question_bank where grade = 'grade12';

-- 3) الواجبات (مفيش تسليمات عليها)
delete from public.assignments where grade = 'grade12';

-- 4) الدروس: بينزل معاها ملفاتها وأسئلة تدريباتها وتقدم الطلاب عليها
delete from public.lessons where course_id = '344ff810-8e1c-464a-9155-a4577c1310ba';

commit;
