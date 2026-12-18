-- تراجع: رجوع أول درس في كل كورس مدفوع لمش مدفوع (اختياري)
begin;
with firsts as (
  select distinct on (l.course_id) l.id
  from public.lessons l
  join public.courses c on c.id = l.course_id
  where l.published and c.published and c.grade <> 'skills'
  order by l.course_id, l.unit nulls last, l.position
)
update public.lessons set is_free = false where id in (select id from firsts);
commit;
