-- ربط أسئلة الامتحانات بدروس المراجعة (الوحدة نفسها) عشان الطالب يشوف «راجع: ...» بدل «مفيش درس مراجعة مربوط».
-- 1) تعبئة الروابط الحالية.
insert into public.question_lesson_links (question_id, lesson_id)
select q.id, l.id
from public.exam_questions q
join public.exams e on e.id = q.exam_id
join public.courses c on c.grade = e.grade
join public.lessons l on l.course_id = c.id and l.unit = q.unit and l.published
where q.unit is not null
  and l.title like 'الوحدة %'
  and not exists (select 1 from public.question_lesson_links k where k.question_id = q.id)
on conflict do nothing;

-- 2) أي سؤال جديد يتضاف بعد كده بيتربط لوحده.
create or replace function public.link_question_to_unit_lesson()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_lesson uuid;
begin
  if new.unit is null then return new; end if;
  select l.id into v_lesson
  from public.exams e
  join public.courses c on c.grade = e.grade
  join public.lessons l on l.course_id = c.id and l.unit = new.unit and l.published
  where e.id = new.exam_id and l.title like 'الوحدة %'
  order by l.position
  limit 1;
  if v_lesson is not null then
    insert into public.question_lesson_links (question_id, lesson_id)
    values (new.id, v_lesson)
    on conflict do nothing;
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_link_question_lesson on public.exam_questions;
create trigger trg_link_question_lesson
after insert on public.exam_questions
for each row execute function public.link_question_to_unit_lesson();
