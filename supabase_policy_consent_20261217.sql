-- موافقة سياسة الاشتراك (2026-12-17)
-- عمودين على البروفايل: أنهي نسخة من السياسة الطالب وافق عليها، وإمتى.
-- والقيمة بتتكتب من الميتاداتا وقت إنشاء الحساب، فالموافقة بتتسجل حتى لو
-- الطالب ماعندوش جلسة بعد التسجيل (تأكيد الإيميل مثلًا).
-- Rollback: supabase_policy_consent_20261217_rollback.sql
alter table public.profiles add column if not exists policy_version text;
alter table public.profiles add column if not exists policy_accepted_at timestamptz;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  insert into public.profiles (id, full_name, grade, approved, policy_version, policy_accepted_at)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when new.raw_user_meta_data ->> 'grade' in ('grade10','grade11','grade12') then new.raw_user_meta_data ->> 'grade' else null end,
    not coalesce((select (s.value #>> '{}') = 'true' from public.app_settings s where s.key = 'require_approval'), false),
    case when new.raw_user_meta_data ? 'policy_version' then new.raw_user_meta_data ->> 'policy_version' else null end,
    case when new.raw_user_meta_data ? 'policy_version' then now() else null end
  ) on conflict (id) do nothing;
  return new;
end;
$function$;
