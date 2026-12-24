-- Englirise — فتح الكورسات/الشهور للكل من إعدادات الموقع (flag.access_map)
-- سياسات قراءة إضافية ضيقة: بتسمح بالقراءة للطالب المسجّل لما الشهر يكون
-- «مفتوح للكل» في site_images، وسيبة باقي السياسات زي ما هي (Permissive = OR).
-- مفيش أي توسيع لصلاحية تانية، ومفيش أي جدول جديد.

create or replace function public.course_month_open(p_course uuid, p_month int)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  raw text;
  j jsonb;
  c jsonb;
  mv text;
begin
  select s.url into raw from public.site_images s where s.key = 'flag.access_map';
  if raw is null or length(btrim(raw)) = 0 then return false; end if;
  begin
    j := raw::jsonb;
  exception when others then
    return false;
  end;
  c := j -> 'courses' -> (p_course::text);
  if c is null then return false; end if;
  mv := coalesce(c -> 'months' ->> (p_month::text), '');
  if mv = 'all' then return true; end if;
  if mv in ('off', 'sub') then return false; end if;
  return coalesce(c ->> 'mode', 'sub') = 'all';
end;
$$;

revoke all on function public.course_month_open(uuid, int) from public;
grant execute on function public.course_month_open(uuid, int) to authenticated, anon;

-- 1) الدروس: قراءة مسموحة لو شهر الدرس مفتوح للكل
drop policy if exists "open access lessons read" on public.lessons;
create policy "open access lessons read" on public.lessons
  for select to authenticated
  using (published and public.course_month_open(course_id, ceil(coalesce(unit, 1) / 2.0)::int));

-- 2) ملفات الدروس: تتبع الدرس المفتوح
drop policy if exists "open access lesson files read" on public.lesson_files;
create policy "open access lesson files read" on public.lesson_files
  for select to authenticated
  using (exists (
    select 1 from public.lessons l
    where l.id = lesson_files.lesson_id
      and l.published
      and public.course_month_open(l.course_id, ceil(coalesce(l.unit, 1) / 2.0)::int)
  ));

-- 3) الامتحانات: امتحان الوحدة بيتفتح مع شهره
drop policy if exists "open access exams read" on public.exams;
create policy "open access exams read" on public.exams
  for select to authenticated
  using (published and exists (
    select 1 from public.courses c
    where c.grade = exams.grade
      and public.course_month_open(c.id, ceil(coalesce(exams.bank_unit, 1) / 2.0)::int)
  ));
