-- تنظيف حساب جوجل اليتيم: لما حد يدخل بجوجل وجيميله مش مربوط بأي حساب عندنا،
-- بنعمل خروج فورًا وبعدها بنمسح حساب الـauth اللي اتكوّن من غير بروفايل.
-- الدالة بتحذف صاحب الجلسة نفسه بس، وبشرط إنه فعلاً من غير بروفايل.
create or replace function public.drop_orphan_google_account()
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  has_profile boolean;
begin
  if uid is null then return false; end if;
  select exists (select 1 from public.profiles p where p.id = uid) into has_profile;
  if has_profile then return false; end if;
  delete from auth.users u where u.id = uid;
  return true;
end;
$$;

revoke all on function public.drop_orphan_google_account() from public;
grant execute on function public.drop_orphan_google_account() to authenticated;
