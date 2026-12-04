-- Englirise monthly results export: admin-only student phone lookup.
-- Phones live only in auth.users, which the browser cannot read. This function returns them to admins only.
create or replace function public.admin_student_phones()
returns table(user_id uuid, phone text)
language sql stable security definer set search_path = public, auth as $$
  select u.id,
         coalesce(nullif(u.raw_user_meta_data->>'phone',''),
                  regexp_replace(split_part(u.email,'@',1),'^englirise\.',''))
  from auth.users u
  where public.is_admin();
$$;
revoke all on function public.admin_student_phones() from public, anon, authenticated;
grant execute on function public.admin_student_phones() to authenticated;
