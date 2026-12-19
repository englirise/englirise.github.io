-- قراءة وكتابة «مقروء» للجرس عن طريق دوال بدل القراءة المباشرة،
-- عشان الـservice worker ميكاشش الرد القديم.
create or replace function public.my_notification_seen()
returns timestamptz
language sql
security definer
set search_path to 'public'
as $$ select seen_at from public.notification_state where user_id = auth.uid() $$;

create or replace function public.mark_notifications_seen()
returns timestamptz
language plpgsql
security definer
set search_path to 'public'
as $$
declare v timestamptz := now();
begin
  if auth.uid() is null then return null; end if;
  insert into public.notification_state (user_id, seen_at, updated_at)
  values (auth.uid(), v, v)
  on conflict (user_id) do update set seen_at = v, updated_at = v;
  return v;
end $$;

grant execute on function public.my_notification_seen() to authenticated;
grant execute on function public.mark_notifications_seen() to authenticated;
