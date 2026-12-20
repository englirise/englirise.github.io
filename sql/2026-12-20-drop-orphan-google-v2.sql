-- نسخة أدق من تنظيف حساب جوجل اليتيم: البروفايل بيتعمل تلقائيًا مع أي تسجيل،
-- فالمعيار مش «مفيش بروفايل» لكن «البروفايل مش مربوط بالإيميل ده».
-- الحساب بيتحذف لو: مفيش بروفايل مربوط بنفس الإيميل في contact_email.
create or replace function public.drop_orphan_google_account()
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  mail text := lower(coalesce(auth.jwt() ->> 'email', ''));
  linked boolean;
begin
  if uid is null then return false; end if;
  if exists (select 1 from public.admins a where a.user_id = uid) then return false; end if;
  select exists (
    select 1 from public.profiles p
     where p.id = uid
       and p.contact_email is not null
       and lower(p.contact_email) = mail
  ) into linked;
  if linked then return false; end if;
  delete from public.lesson_progress lp where lp.user_id = uid;
  delete from public.profiles p where p.id = uid;
  delete from auth.users u where u.id = uid;
  return true;
end;
$$;

revoke all on function public.drop_orphan_google_account() from public;
grant execute on function public.drop_orphan_google_account() to authenticated;
