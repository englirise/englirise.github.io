-- رول-باك موافقة السياسة: بيمسح العمودين وبيرجّع دالة إنشاء البروفايل زي ما كانت.
alter table public.profiles drop column if exists policy_version;
alter table public.profiles drop column if exists policy_accepted_at;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  insert into public.profiles (id, full_name, grade, approved)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when new.raw_user_meta_data ->> 'grade' in ('grade10','grade11','grade12') then new.raw_user_meta_data ->> 'grade' else null end,
    not coalesce((select (s.value #>> '{}') = 'true' from public.app_settings s where s.key = 'require_approval'), false)
  ) on conflict (id) do nothing;
  return new;
end;
$function$;
