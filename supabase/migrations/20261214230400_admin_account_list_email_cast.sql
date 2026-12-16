create or replace function public.admin_list_accounts(p_grade text default null)
returns table (
  user_id uuid,
  full_name text,
  grade text,
  approved boolean,
  email text,
  created_at timestamptz,
  login_blocked boolean
)
language plpgsql
stable
security definer
set search_path = pg_catalog
as $function$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'admin access required' using errcode = '42501';
  end if;
  return query
  select p.id, p.full_name, p.grade, p.approved, u.email::text, u.created_at,
         (u.banned_until is not null and u.banned_until > now())
  from public.profiles p
  join auth.users u on u.id = p.id
  where p_grade is null or p.grade = p_grade
  order by u.created_at desc, p.full_name;
end;
$function$;