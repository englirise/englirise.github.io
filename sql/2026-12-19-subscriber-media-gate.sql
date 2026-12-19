-- قفل صوت الليسننج وفيديوهات خطة الأسبوع على المشتركين (من ناحية السيرفر).
-- الملفات دي في المخزن الخاص lesson-files تحت listening/ و week-plan/،
-- وكان فيه بوليسي بيدّي أي طالب مسجّل حق يوقّع لها رابط.
-- البوليسي الجديدة بتسمح للمشترك بس (أو الأدمن).
-- المشترك = عنده course_access ساري، أو student_month_access ساري، أو أدمن.
-- الدروس المجانية مش متأثرة: ملفاتها بتمشي على بوليسي "Students read accessible lesson-files objects".

create or replace function public.is_subscriber()
returns boolean
language sql
stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select auth.uid() is not null and (
    public.is_admin()
    or exists (
      select 1 from public.course_access a
      join public.courses c on c.id = a.course_id
      where a.user_id = auth.uid()
        and (c.access_days is null or a.granted_at + make_interval(days => c.access_days) > now())
    )
    or exists (
      select 1 from public.student_month_access m
      where m.user_id = auth.uid()
        and m.starts_at <= now()
        and m.expires_at > now()
    )
  );
$$;
grant execute on function public.is_subscriber() to authenticated, anon;

drop policy if exists "Students read listening audio" on storage.objects;
drop policy if exists "Students read week-plan videos" on storage.objects;
drop policy if exists "Subscribers read listening audio" on storage.objects;
drop policy if exists "Subscribers read week-plan videos" on storage.objects;

create policy "Subscribers read listening audio"
on storage.objects for select to authenticated
using (bucket_id = 'lesson-files' and name like 'listening/%' and public.is_subscriber());

create policy "Subscribers read week-plan videos"
on storage.objects for select to authenticated
using (bucket_id = 'lesson-files' and name like 'week-plan/%' and public.is_subscriber());

-- rollback:
-- drop policy "Subscribers read listening audio" on storage.objects;
-- drop policy "Subscribers read week-plan videos" on storage.objects;
-- create policy "Students read listening audio" on storage.objects for select to authenticated
--   using (bucket_id='lesson-files' and name like 'listening/%');
-- create policy "Students read week-plan videos" on storage.objects for select to authenticated
--   using (bucket_id='lesson-files' and name like 'week-plan/%');
