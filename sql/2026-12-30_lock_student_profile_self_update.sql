-- =====================================================================
-- Englirise — قفل تعديل الطالب على بياناته الشخصية (٣٠ ديسمبر ٢٠٢٦)
-- الحالة قبل: profiles كان فيه سياستين UPDATE للطالب ("Students can update
-- own profile" و"Students can update their own profile") + triggers
-- (protect_grade / protect_approved / protect_content_admin) بتحمي بعض الحقول.
-- الثغرة: full_name و contact_email و student_type كانوا مفتوحين للطالب.
-- الحل: trigger واحد بيقفل حقول الهوية على أي تحديث من غير الأدمن، ويسيب
-- الحقول اللي الطالب فعلًا محتاجها (policy_version, policy_accepted_at,
-- tour_done, show_on_class_board).
-- نُفِّذ فعليًا على المشروع muylazfwejossqxfxgis في ٢٩/١٢/٢٠٢٦ ٢٢:٤٣ UTC.
-- التراجع: ملف *_rollback.sql
-- =====================================================================
begin;

create or replace function public.profiles_guard_self_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- service role / سكربتات السيرفر (مفيش مستخدم) تعدي
  if auth.uid() is null then return new; end if;
  -- الأدمن يعدل كل حاجة
  if coalesce(public.is_admin(), false) then return new; end if;
  -- الطالب: حقول الهوية مقفولة
  if new.full_name    is distinct from old.full_name
     or new.grade       is distinct from old.grade
     or new.approved    is distinct from old.approved
     or new.student_type is distinct from old.student_type
     or new.contact_email is distinct from old.contact_email
     or new.content_admin is distinct from old.content_admin then
    raise exception 'profile_fields_locked'
      using errcode = '42501',
            hint = 'identity fields are admin-only';
  end if;
  return new;
end $$;

drop trigger if exists profiles_guard_self_update on public.profiles;
create trigger profiles_guard_self_update
  before update on public.profiles
  for each row execute function public.profiles_guard_self_update();

commit;
