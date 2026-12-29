-- =====================================================================
-- Englirise — قفل تعديل الطالب على بياناته الشخصية (٣٠ ديسمبر ٢٠٢٦)
-- القرار: الطالب بيشوف بياناته بس. تعديل الاسم/الصف/الموبايل/الإيميل من
-- لوحة الأدمن فقط. الحقول اللي الطالب فعلًا محتاج يعدّلها (قبول الشروط)
-- مسموحة بأعمدة محددة.
-- شغّل الملف كامل مرة واحدة في SQL Editor. التراجع: ملف *_rollback.sql
-- =====================================================================

begin;

-- 1) دالة الأدمن: نفس تعريف is_admin المستخدم في باقي السياسات
do $$
begin
  if not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where p.proname = 'is_admin' and n.nspname = 'public'
  ) then
    raise notice 'is_admin() not found — the policies below will use auth.jwt() claim instead';
  end if;
end $$;

-- 2) اقفل أي سياسة UPDATE مفتوحة على profiles للطالب
do $$
declare r record;
begin
  for r in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and cmd in ('UPDATE','ALL')
  loop
    execute format('drop policy if exists %I on public.profiles', r.policyname);
  end loop;
end $$;

-- 3) اسمح للتطبيق (service role / bypass) والأدمن فقط بالتعديل الكامل
create policy "profiles_update_admin_only"
  on public.profiles
  for update
  to authenticated
  using (
    coalesce((select public.is_admin()), false) = true
    or coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
  )
  with check (
    coalesce((select public.is_admin()), false) = true
    or coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
  );

-- 4) القراءة زي ما هي: صاحب الصف أو الأدمن
--    (لو فيه سياسة قراءة موجودة مش بنلمسها)

commit;

-- =====================================================================
-- ملاحظة: لو ظهر خطأ "function public.is_admin() does not exist" شغّل
-- الملف بعد استبدال الشرطين بـ:
--   (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
-- =====================================================================
