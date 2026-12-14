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
  select p.id, p.full_name, p.grade, p.approved, u.email, u.created_at,
         (u.banned_until is not null and u.banned_until > now())
  from public.profiles p
  join auth.users u on u.id = p.id
  where p_grade is null or p.grade = p_grade
  order by u.created_at desc, p.full_name;
end;
$function$;

create or replace function public.admin_set_account_blocked(p_user_id uuid, p_blocked boolean)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'admin access required' using errcode = '42501';
  end if;
  if p_user_id is null or p_blocked is null then
    raise exception 'user and blocked state are required' using errcode = '22004';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'cannot block the current admin account' using errcode = '42501';
  end if;
  update auth.users
  set banned_until = case when p_blocked then now() + interval '100 years' else null end,
      updated_at = now()
  where id = p_user_id;
  if not found then
    raise exception 'account not found' using errcode = 'P0002';
  end if;
  if p_blocked then
    delete from auth.sessions where user_id = p_user_id;
  end if;
  return jsonb_build_object('ok', true, 'user_id', p_user_id, 'login_blocked', p_blocked);
end;
$function$;

revoke all on function public.admin_list_accounts(text) from public, anon;
revoke all on function public.admin_set_account_blocked(uuid, boolean) from public, anon;
grant execute on function public.admin_list_accounts(text) to authenticated;
grant execute on function public.admin_set_account_blocked(uuid, boolean) to authenticated;