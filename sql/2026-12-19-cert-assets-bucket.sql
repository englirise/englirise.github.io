-- باكت لصور الشهادات (خلفية قابلة للتبديل من اللوحة)
insert into storage.buckets (id, name, public) values ('site-assets','site-assets', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read site assets" on storage.objects;
create policy "Public read site assets" on storage.objects
  for select to public using (bucket_id = 'site-assets');

drop policy if exists "Admins write site assets" on storage.objects;
create policy "Admins write site assets" on storage.objects
  for insert to authenticated with check (bucket_id = 'site-assets' and public.is_admin());

drop policy if exists "Admins update site assets" on storage.objects;
create policy "Admins update site assets" on storage.objects
  for update to authenticated using (bucket_id = 'site-assets' and public.is_admin());

drop policy if exists "Admins delete site assets" on storage.objects;
create policy "Admins delete site assets" on storage.objects
  for delete to authenticated using (bucket_id = 'site-assets' and public.is_admin());
