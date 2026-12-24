-- أغلفة الكورسات على الصفحة الرئيسية لكل الزوار وللطلاب المسجلين
-- اتطبّق على السيرفر فعلًا (2026-12-17). الملف ده للسجل عشان أي نسخة جديدة تبقى زيها.
--
-- المشكلة: سياسة قراءة جدول courses للطالب المسجل بتسمح له بصف صفه بس
-- ("Students read own grade courses"), فالصفحة الرئيسية كانت بتاخد غلاف صف
-- الطالب وتلات كروت الصفوف التانية تفضل من غير صورة.
--
-- الحل: دالة قراءة واحدة بترجّع grade و cover_url للكورسات المنشورة بس.
-- مفيش عنوان ولا وصف ولا أي عمود تاني، ومفيش معاملات، فمينفعش تتوجّه لطالب
-- أو لصف معيّن. SECURITY DEFINER عشان تقرا الكورسات كلها بغض النظر عن RLS
-- على الجدول، والصلاحية على الدالة نفسها بس.
-- Rollback: supabase_course_covers_public_rpc_20261217_rollback.sql
create or replace function public.public_course_covers()
returns table (grade text, cover_url text)
language sql
stable
security definer
set search_path = public
as $$
  select c.grade, c.cover_url
    from public.courses c
   where c.published = true
     and c.cover_url is not null
   order by c.grade;
$$;

revoke all on function public.public_course_covers() from public;
grant execute on function public.public_course_covers() to anon, authenticated;
