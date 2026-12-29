-- تراجع عن قفل تعديل بيانات الطالب — يرجّع سلوك ما قبل ٣٠ ديسمبر ٢٠٢٦
begin;
drop trigger if exists profiles_guard_self_update on public.profiles;
drop function if exists public.profiles_guard_self_update();
commit;
