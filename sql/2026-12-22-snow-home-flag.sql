-- مفتاح «تلج الصفحة الرئيسية» في feature_flags() (القيمة في app_settings بالمفتاح snow_home).
-- الافتراضي مفعّل. الواجهة بتقرا المفتاح من feature_flags() قبل ما تحمّل js/snow.js،
-- فلو مقفول مفيش سكربت ولا كانفس خالص.
create or replace function public.feature_flags()
returns jsonb
language sql
security definer
set search_path to 'public'
as $function$
  select jsonb_build_object(
    'tour', coalesce((select value from public.app_settings where key = 'tour_enabled'), 'true'::jsonb),
    'notify_grade10', coalesce((select value from public.app_settings where key = 'notify_grade10'), 'true'::jsonb),
    'notify_grade11', coalesce((select value from public.app_settings where key = 'notify_grade11'), 'true'::jsonb),
    'notify_grade12', coalesce((select value from public.app_settings where key = 'notify_grade12'), 'true'::jsonb),
    'weekly_summary', coalesce((select value from public.app_settings where key = 'weekly_summary_enabled'), 'false'::jsonb),
    'device_lock', coalesce((select value from public.app_settings where key = 'device_lock_enabled'), 'true'::jsonb),
    'library', coalesce((select value from public.app_settings where key = 'library_enabled'), 'false'::jsonb),
    'snow', coalesce((select value from public.app_settings where key = 'snow_home'), 'true'::jsonb)
  )
$function$;
