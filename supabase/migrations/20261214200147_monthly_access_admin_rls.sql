-- Safe admin operations for monthly subscriptions.
-- This does not lock any lesson or alter existing student/course records.
revoke all on table public.student_month_access from anon, authenticated;
grant select, insert, update, delete on table public.student_month_access to authenticated;
drop policy if exists "Admins insert monthly access" on public.student_month_access;
create policy "Admins insert monthly access" on public.student_month_access for insert to authenticated with check (public.is_admin() and granted_by = auth.uid());
drop policy if exists "Admins update monthly access" on public.student_month_access;
create policy "Admins update monthly access" on public.student_month_access for update to authenticated using (public.is_admin()) with check (public.is_admin() and granted_by = auth.uid());
drop policy if exists "Admins delete monthly access" on public.student_month_access;
create policy "Admins delete monthly access" on public.student_month_access for delete to authenticated using (public.is_admin());
alter function public.my_month_access(uuid) security invoker;
alter function public.my_month_access(uuid) set search_path = '';
alter function public.admin_month_access(uuid, uuid) security invoker;
alter function public.admin_month_access(uuid, uuid) set search_path = '';
alter function public.admin_grant_month_access(uuid, uuid, smallint, integer) security invoker;
alter function public.admin_grant_month_access(uuid, uuid, smallint, integer) set search_path = '';
alter function public.admin_revoke_month_access(uuid, uuid, smallint) security invoker;
alter function public.admin_revoke_month_access(uuid, uuid, smallint) set search_path = '';
revoke all on function public.my_month_access(uuid) from public, anon;
revoke all on function public.admin_month_access(uuid, uuid) from public, anon;
revoke all on function public.admin_grant_month_access(uuid, uuid, smallint, integer) from public, anon;
revoke all on function public.admin_revoke_month_access(uuid, uuid, smallint) from public, anon;
grant execute on function public.my_month_access(uuid) to authenticated;
grant execute on function public.admin_month_access(uuid, uuid) to authenticated;
grant execute on function public.admin_grant_month_access(uuid, uuid, smallint, integer) to authenticated;
grant execute on function public.admin_revoke_month_access(uuid, uuid, smallint) to authenticated;