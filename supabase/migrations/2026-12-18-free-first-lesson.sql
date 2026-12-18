-- أول درس في كل كورس مدفوع بيبقى مجاني: أي زائر أو طالب من غير اشتراك يفتحه،
-- وبيظهر في صفحة الدروس المجانية (public_free_lessons بتقرا is_free).
-- تغيير بيانات بس، مفيش تغيير في الجداول.
begin;
with firsts as (
  select distinct on (l.course_id) l.id
  from public.lessons l
  join public.courses c on c.id = l.course_id
  where l.published and c.published and c.grade <> 'skills'
  order by l.course_id, l.unit nulls last, l.position
)
update public.lessons set is_free = true
where id in (select id from firsts) and is_free is not true;
commit;
