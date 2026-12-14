create table if not exists public.admin_account_audit (
  id bigint generated always as identity primary key,
  actor_user_id uuid,
  actor_name text,
  target_user_id uuid,
  target_name text,
  action text not null check (action in ('account_blocked','account_unblocked')),
  was_blocked boolean not null,
  is_blocked boolean not null,
  created_at timestamptz not null default now()
);

alter table public.admin_account_audit enable row level security;
revoke all on table public.admin_account_audit from public, anon, authenticated;

create index if not exists admin_account_audit_created_at_idx
  on public.admin_account_audit (created_at desc);

create or replace function public.admin_set_account_blocked(p_user_id uuid, p_blocked boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_previous_blocked boolean;
  v_target_name text;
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

  select (u.banned_until is not null and u.banned_until > pg_catalog.now()),
         p.full_name
    into v_previous_blocked, v_target_name
  from auth.users u
  left join public.profiles p on p.id = u.id
  where u.id = p_user_id
  for update of u;

  if not found then
    raise exception 'account not found' using errcode = 'P0002';
  end if;

  update auth.users
  set banned_until = case when p_blocked then pg_catalog.now() + interval '100 years' else null end,
      updated_at = pg_catalog.now()
  where id = p_user_id;

  if p_blocked then
    delete from auth.sessions where user_id = p_user_id;
  end if;

  if v_previous_blocked is distinct from p_blocked then
    insert into public.admin_account_audit (
      actor_user_id, actor_name, target_user_id, target_name,
      action, was_blocked, is_blocked
    )
    select auth.uid(), actor.full_name, p_user_id, v_target_name,
           case when p_blocked then 'account_blocked' else 'account_unblocked' end,
           v_previous_blocked, p_blocked
    from public.profiles actor
    where actor.id = auth.uid();
  end if;

  return pg_catalog.jsonb_build_object(
    'ok', true, 'user_id', p_user_id, 'login_blocked', p_blocked,
    'changed', v_previous_blocked is distinct from p_blocked
  );
end;
$function$;

create or replace function public.admin_list_account_audit(p_limit integer default 50)
returns table (
  id bigint,
  actor_name text,
  target_name text,
  action text,
  was_blocked boolean,
  is_blocked boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'admin access required' using errcode = '42501';
  end if;
  return query
  select a.id, a.actor_name, a.target_name, a.action,
         a.was_blocked, a.is_blocked, a.created_at
  from public.admin_account_audit a
  order by a.created_at desc, a.id desc
  limit greatest(1, least(coalesce(p_limit, 50), 200));
end;
$function$;

revoke all on function public.admin_set_account_blocked(uuid, boolean) from public, anon;
revoke all on function public.admin_list_account_audit(integer) from public, anon;
grant execute on function public.admin_set_account_blocked(uuid, boolean) to authenticated;
grant execute on function public.admin_list_account_audit(integer) to authenticated;