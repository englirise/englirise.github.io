-- Englirise: deleting a student now leaves nothing behind.
-- The old admin_delete_student only deleted auth.users and relied on cascade.
-- Tables that key on the student WITHOUT a foreign key (exam_attempt_answers is
-- the one we caught: 20 rows survived a delete) were left behind as orphans.
--
-- This replaces the function with a schema-driven cleanup: before the login is
-- deleted it clears every public table that points at the student, whether the
-- link is a foreign key or just a column, so a table added later is covered
-- without editing this function again. Deletes run in passes because a child
-- table can fail while its parent still has rows; the next pass retries.
-- Additive: one function replaced, no table, column, row or policy touched.
-- Rollback: supabase_delete_student_cleanup_rollback.sql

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
  v_pass integer;
  v_done integer;
  v_cleaned text[] := '{}';
  v_skipped text[] := '{}';
  v_tbl text;
  v_col text;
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

  -- 1) Rows the student owns, in every public table that points at a user
  --    (foreign key or plain column), cascading or not. Five passes so a child
  --    table blocked by its parent on one pass gets cleared on the next.
  for v_pass in 1..5 loop
    v_done := 0;
    for v_tbl, v_col in
      select t.relname, a.attname
        from pg_constraint c
        join pg_class t on t.oid = c.conrelid
        join pg_namespace n on n.oid = t.relnamespace
        join unnest(c.conkey) k(attnum) on true
        join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum
       where c.contype = 'f'
         and c.confdeltype <> 'c'
         and n.nspname = 'public'
         and c.confrelid in ('auth.users'::regclass, 'public.profiles'::regclass)
         and a.attname in ('user_id', 'student_id')
      union
      select col.table_name, col.column_name
        from information_schema.columns col
       where col.table_schema = 'public'
         and col.column_name in ('user_id', 'student_id')
         and not exists (
           select 1
             from pg_constraint p
             join pg_class t2 on t2.oid = p.conrelid
             join pg_attribute a2 on a2.attrelid = p.conrelid and a2.attnum = any(p.conkey)
            where p.contype = 'f' and t2.relname = col.table_name and a2.attname = col.column_name
         )
    loop
      begin
        execute format('delete from public.%I where %I = $1', v_tbl, v_col) using p_user_id;
        v_done := v_done + 1;
        if not (v_tbl in (select unnest(v_cleaned))) then
          v_cleaned := v_cleaned || (v_tbl || '.' || v_col);
        end if;
        v_skipped := array_remove(v_skipped, v_tbl || '.' || v_col);
      exception when others then
        if not (v_tbl in (select unnest(v_skipped))) then
          v_skipped := v_skipped || (v_tbl || '.' || v_col);
        end if;
      end;
    end loop;
    exit when v_done = 0;
  end loop;

  -- 2) Rows that merely mention the student (who recorded attendance, who
  --    redeemed a code): keep the row, clear the person.
  for v_tbl, v_col in
    select t.relname, a.attname
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
      join unnest(c.conkey) k(attnum) on true
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum
     where c.contype = 'f'
       and n.nspname = 'public'
       and c.confrelid in ('auth.users'::regclass, 'public.profiles'::regclass)
       and a.attname in ('recorded_by', 'redeemed_by')
    union
    select col.table_name, col.column_name
      from information_schema.columns col
     where col.table_schema = 'public'
       and col.column_name in ('recorded_by', 'redeemed_by')
       and not exists (
         select 1
           from pg_constraint p
           join pg_class t2 on t2.oid = p.conrelid
           join pg_attribute a2 on a2.attrelid = p.conrelid and a2.attnum = any(p.conkey)
          where p.contype = 'f' and t2.relname = col.table_name and a2.attname = col.column_name
       )
  loop
    begin
      execute format('update public.%I set %I = null where %I = $1', v_tbl, v_col, v_col) using p_user_id;
    exception when others then
      if not (v_tbl in (select unnest(v_skipped))) then
        v_skipped := v_skipped || (v_tbl || '.' || v_col);
      end if;
    end;
  end loop;

  -- 3) The login last: everything else that cascades from it goes with it.
  delete from auth.users where id = p_user_id;

  if exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'delete_incomplete';
  end if;

  return jsonb_build_object(
    'ok', true,
    'name', coalesce(v_name, ''),
    'email', coalesce(v_email, ''),
    'lessons', v_progress,
    'exam_results', v_results,
    'tables_cleaned', v_cleaned,
    'tables_skipped', v_skipped
  );
end;
$$;

revoke all on function public.admin_delete_student(uuid) from public, anon;
grant execute on function public.admin_delete_student(uuid) to authenticated;
