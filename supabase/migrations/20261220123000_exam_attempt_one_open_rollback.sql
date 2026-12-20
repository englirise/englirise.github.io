-- رجوع: نشيل القيد بس (مفيش استرجاع للصفوف اللي اتشالت في التنظيف).
alter table public.exam_attempts
  drop constraint if exists exam_attempts_user_id_exam_id_key;
