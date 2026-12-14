alter table public.admin_account_audit
  drop constraint if exists admin_account_audit_action_check;

alter table public.admin_account_audit
  add constraint admin_account_audit_action_check
  check (action in ('account_blocked','account_unblocked','account_deleted'));

create or replace function public.admin_delete_account(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_name text;
  v_result jsonb;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'admin access required' using errcode = '42501';
  end if;
  if p_user_id is null or p_user_id = auth.uid() then
    raise exception 'invalid account target' using errcode = '42501';
  end if;

  select p.full_name into v_name
  from public.profiles p
  where p.id = p_user_id;

  if v_name is null then
    raise exception 'account not found' using errcode = 'P0002';
  end if;

  -- Existing deletion routine protects admin accounts and removes owned rows.
  v_result := public.admin_delete_student(p_user_id);

  insert into public.admin_account_audit (
    actor_user_id, actor_name, target_user_id, target_name,
    action, was_blocked, is_blocked
  )
  select auth.uid(), actor.full_name, p_user_id, v_name,
         'account_deleted', false, true
  from public.profiles actor
  where actor.id = auth.uid();

  return v_result || pg_catalog.jsonb_build_object('deleted', true);
end;
$function$;

revoke all on function public.admin_delete_account(uuid) from public, anon;
grant execute on function public.admin_delete_account(uuid) to authenticated;