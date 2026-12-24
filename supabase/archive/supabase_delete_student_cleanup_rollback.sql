-- Englirise: rollback for supabase_delete_student_cleanup.sql
-- Puts admin_delete_student back to the version in supabase_account_selfservice.sql.

create or replace function public.admin_delete_student(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_name text;
  v_email text;
  v_progress integer := 0;
  v_results integer := 0;
begin
  if not public.is_admin() then
    raise exception 'not_allowed';
  end if;
  if p_user_id is null then
    raise exception 'missing_student';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'cannot_delete_self';
  end if;
  if exists (select 1 from public.admins a where a.user_id = p_user_id) then
    raise exception 'cannot_delete_admin';
  end if;

  select full_name into v_name from public.profiles where id = p_user_id;
  select email into v_email from auth.users where id = p_user_id;
  if v_email is null then
    raise exception 'student_not_found';
  end if;

  select count(*) into v_progress from public.lesson_progress where user_id = p_user_id;
  select count(*) into v_results from public.exam_results where user_id = p_user_id;

  begin
    update public.live_attendance set recorded_by = null where recorded_by = p_user_id;
  exception when not_null_violation then
    raise exception 'attendance_rows_block_delete';
  end;

  delete from auth.users where id = p_user_id;

  if exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'delete_incomplete';
  end if;

  return jsonb_build_object(
    'ok', true,
    'name', coalesce(v_name, ''),
    'email', coalesce(v_email, ''),
    'lessons', v_progress,
    'exam_results', v_results
  );
end;
$$;

revoke all on function public.admin_delete_student(uuid) from public, anon;
grant execute on function public.admin_delete_student(uuid) to authenticated;
