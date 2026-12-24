-- مسح 818 مهمة خطة طالب كانت مربوطة بدروس تالتة ثانوي (2026-12-17)
-- الصفوف دي اتصدّرت قبل المسح في: supabase/backups/grade12-20261217/study_plan_tasks.csv
-- وبعد ما الدروس اتمسحت بقى lesson_id بتاعها NULL. بنمسحها بالـid من النسخة
-- الاحتياطية، فمفيش أي مهمة تانية (مربوطة بدرس موجود، أو قديمة) بتتلمس.
-- رجوع: supabase_grade12_content_delete_20261217_rollback.sql
begin;
create temp table g12_tasks (id uuid) on commit drop;
\copy g12_tasks (id) from program 'cut -d, -f1 supabase/backups/grade12-20261217/study_plan_tasks.csv | tail -n +2'
delete from public.study_plan_tasks t using g12_tasks g where g.id = t.id;
commit;
