-- محاولة امتحان واحدة لكل طالب لكل امتحان.
-- القيد ده موجود فعلاً في القاعدة باسم exam_attempts_user_id_exam_id_key،
-- والملف ده بيضمن وجوده على أي نسخة جديدة (idempotent) وبينضّف أي تكرار
-- قبل ما يحطه لو النسخة القديمة كانت مفيهاش القيد.

-- ١) تنظيف: لو فيه أكتر من محاولة لنفس الطالب/الامتحان، نسيب الأحدث ونمسح الباقي.
with dupes as (
  select id,
         row_number() over (partition by user_id, exam_id order by created_at desc, id desc) as rn
  from public.exam_attempts
)
delete from public.exam_attempts a
using dupes d
where a.id = d.id and d.rn > 1;

-- ٢) القيد نفسه.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.exam_attempts'::regclass
      and conname = 'exam_attempts_user_id_exam_id_key'
  ) then
    alter table public.exam_attempts
      add constraint exam_attempts_user_id_exam_id_key unique (user_id, exam_id);
  end if;
end $$;
