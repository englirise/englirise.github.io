-- رجوع مسح محتوى تالتة ثانوي — بيرجّع الصفوف من النسخة الاحتياطية
--
-- ملفات البيانات (12 ملف CSV) مش في الريبو لأنه عام وفيها معرّفات مستخدمين.
-- مكانها: Google Drive ← Englirise Backups ← grade12-content-20261217
-- https://drive.google.com/drive/folders/1zHKG2IsxZl1x_8h-DmtTQ3fizhQvtpUH
-- قبل التشغيل: نزّل الملفات دي في نفس المسار اللي تحت (supabase/backups/grade12-20261217/).
-- الاستخدام: psql "$DATABASE_URL" -f supabase_grade12_content_delete_20261217_rollback.sql
-- ملاحظة: لو المحتوى اترفع تاني بعد المسح، هيتعارض على المفاتيح الأساسية.
\set ON_ERROR_STOP on
begin;
\copy public.lessons from 'supabase/backups/grade12-20261217/lessons.csv' csv header
\copy public.lesson_files from 'supabase/backups/grade12-20261217/lesson_files.csv' csv header
\copy public.lesson_quiz_questions from 'supabase/backups/grade12-20261217/lesson_quiz_questions.csv' csv header
\copy public.exams from 'supabase/backups/grade12-20261217/exams.csv' csv header
\copy public.exam_questions from 'supabase/backups/grade12-20261217/exam_questions.csv' csv header
\copy public.exam_answers from 'supabase/backups/grade12-20261217/exam_answers.csv' csv header
\copy public.exam_written_questions from 'supabase/backups/grade12-20261217/exam_written_questions.csv' csv header
\copy public.exam_question_bank from 'supabase/backups/grade12-20261217/exam_question_bank.csv' csv header
\copy public.assignments from 'supabase/backups/grade12-20261217/assignments.csv' csv header
-- تقدم الطلاب ومهام خطتهم: بيرجعوا لو لسه مش موجودين
\copy public.lesson_progress from 'supabase/backups/grade12-20261217/lesson_progress.csv' csv header
-- مهام خطة الطالب الـ818 (بعد الدروس عشان رابط الدرس)
\copy public.study_plan_tasks from 'supabase/backups/grade12-20261217/study_plan_tasks.csv' csv header
commit;
