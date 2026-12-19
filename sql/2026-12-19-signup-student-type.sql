-- تسجيل: نحفظ «بتذاكر إزاي؟» في البروفايل وقت إنشاء الحساب.
-- قبل كده كان بيتخزن في بيانات المستخدم بس، فالبروفايل يفضل فاضي واللوحة متعرفهمش.
-- (رقم ولي الأمر مش موجود كعمود في profiles، فمش بنكتبه هنا.)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  insert into public.profiles (id, full_name, grade, approved, policy_version, policy_accepted_at, student_type)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when new.raw_user_meta_data ->> 'grade' in ('grade10','grade11','grade12') then new.raw_user_meta_data ->> 'grade' else null end,
    not coalesce((select (s.value #>> '{}') = 'true' from public.app_settings s where s.key = 'require_approval'), false),
    case when new.raw_user_meta_data ? 'policy_version' then new.raw_user_meta_data ->> 'policy_version' else null end,
    case when new.raw_user_meta_data ? 'policy_version' then now() else null end,
    case when new.raw_user_meta_data ->> 'student_type' in ('center','online') then new.raw_user_meta_data ->> 'student_type' else null end
  ) on conflict (id) do nothing;
  return new;
end;
$function$;
