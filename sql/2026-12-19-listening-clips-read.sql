-- قراءة دروس الاستماع للطلبة المسجّلين: المقاطع المنشورة بس.
-- الجدول بيتكتب من لوحة التحكم (بوليسي الأدمن في الملف اللي قبله).
drop policy if exists "Students read published listening clips" on public.listening_clips;
create policy "Students read published listening clips"
on public.listening_clips for select to authenticated
using (published = true);

-- الجرانتس: الجدول الجديد محتاجها صريحة، وإلا القراءة ترد 403.
grant select on public.listening_clips to authenticated;
grant insert, update, delete on public.listening_clips to authenticated;
