-- مفاتيح المميزات: كل حاجة جديدة ليها مفتاح تشغيل/إيقاف في اللوحة.
-- التخزين في app_settings (قراءته للأدمن بس)، والصفحات العامة بتقرا من
-- دالة feature_flags() اللي بترجّع المفاتيح المسموح بيها للجميع.

insert into public.app_settings (key, value)
values ('tour_enabled', 'true'::jsonb)
on conflict (key) do nothing;

insert into public.app_settings (key, value)
values ('notify_grade10', 'true'::jsonb), ('notify_grade11', 'true'::jsonb), ('notify_grade12', 'true'::jsonb)
on conflict (key) do nothing;

insert into public.app_settings (key, value)
values ('weekly_summary_enabled', 'false'::jsonb)
on conflict (key) do nothing;

create or replace function public.feature_flags()
returns jsonb
language sql
security definer
set search_path to 'public'
as $$
  select jsonb_build_object(
    'tour', coalesce((select value from public.app_settings where key = 'tour_enabled'), 'true'::jsonb),
    'notify_grade10', coalesce((select value from public.app_settings where key = 'notify_grade10'), 'true'::jsonb),
    'notify_grade11', coalesce((select value from public.app_settings where key = 'notify_grade11'), 'true'::jsonb),
    'notify_grade12', coalesce((select value from public.app_settings where key = 'notify_grade12'), 'true'::jsonb),
    'weekly_summary', coalesce((select value from public.app_settings where key = 'weekly_summary_enabled'), 'false'::jsonb)
  )
$$;

grant execute on function public.feature_flags() to anon, authenticated;
