-- تراجع عن قفل تعديل بيانات الطالب — يرجّع سلوك ما قبل ٣٠ ديسمبر ٢٠٢٦
begin;

drop policy if exists "profiles_update_admin_only" on public.profiles;

-- السياسة الأصلية: الطالب يقدر يعدّل صفّه بنفسه
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

commit;
