-- Englirise: student self-service account management + admin delete-student.
-- ADDITIVE and safe to run on a live database:
--   * One nullable column on profiles (contact_email). Nothing existing is altered.
--   * Three new functions: normalize_eg_phone, change_my_phone, student_email_matches.
--   * One new admin-only function: admin_delete_student.
--   * No policy, trigger or table is changed. Existing rows keep working.
-- Rollback: supabase_account_selfservice_rollback.sql

-- 1) A real contact email the student owns. Login identity stays the phone
--    (englirise.<phone>@gmail.com); this address is only used to send the
--    password-reset link.
alter table public.profiles add column if not exists contact_email text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_contact_email_fmt') then
    alter table public.profiles
      add constraint profiles_contact_email_fmt
      check (contact_email is null or contact_email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[a-z]{2,}$');
  end if;
end $$;

create index if not exists profiles_contact_email_idx on public.profiles (lower(contact_email));

-- 2) Egyptian mobile numbers, normalised the same way the app does it.
create or replace function public.normalize_eg_phone(p_phone text)
returns text
language sql
immutable
set search_path = pg_catalog
as $$
  with d as (select regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g') as s)
  select case
    when s like '0020%' then '0' || substr(s, 5)
    when length(s) = 12 and s like '20%' then '0' || substr(s, 3)
    when length(s) = 10 and s like '1%' then '0' || s
    else s
  end
  from d;
$$;

revoke all on function public.normalize_eg_phone(text) from public, anon;
grant execute on function public.normalize_eg_phone(text) to authenticated, anon;

-- 3) The student changes their own mobile number. The login identity is the
--    phone, so the auth email moves with it. Only the signed-in account can
--    do this, and a number already in use is refused.
create or replace function public.change_my_phone(p_new_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_uid uuid := auth.uid();
  v_phone text;
  v_new_email text;
  v_old_email text;
begin
  if v_uid is null then
    raise exception 'not_signed_in';
  end if;

  v_phone := public.normalize_eg_phone(p_new_phone);
  if v_phone !~ '^01[0125][0-9]{8}$' then
    raise exception 'invalid_phone';
  end if;

  v_new_email := 'englirise.' || v_phone || '@gmail.com';

  select email into v_old_email from auth.users where id = v_uid;
  if lower(coalesce(v_old_email, '')) = v_new_email then
    return jsonb_build_object('ok', true, 'phone', v_phone, 'unchanged', true);
  end if;

  if exists (select 1 from auth.users where lower(email) = v_new_email and id <> v_uid) then
    raise exception 'phone_taken';
  end if;

  update auth.users
     set email = v_new_email,
         email_change = '',
         email_change_token_current = '',
         email_change_confirm_status = 0,
         raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('phone', v_phone),
         updated_at = now()
   where id = v_uid;

  update auth.identities
     set identity_data = coalesce(identity_data, '{}'::jsonb) || jsonb_build_object('email', v_new_email),
         provider_id = v_new_email,
         updated_at = now()
   where user_id = v_uid and provider = 'email';

  return jsonb_build_object('ok', true, 'phone', v_phone);
end;
$$;

revoke all on function public.change_my_phone(text) from public, anon;
grant execute on function public.change_my_phone(text) to authenticated;

-- 4) Before anyone is signed in: does this email belong to this phone's account?
--    Used by the "forgot my password" form, which then asks Supabase Auth to
--    send the reset link to that address. Returns only true/false, never the
--    stored address.
create or replace function public.student_email_matches(p_phone text, p_email text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select exists (
    select 1
    from auth.users u
    join public.profiles p on p.id = u.id
    where lower(u.email) = 'englirise.' || public.normalize_eg_phone(p_phone) || '@gmail.com'
      and p.contact_email is not null
      and lower(btrim(p.contact_email)) = lower(btrim(coalesce(p_email, '')))
  );
$$;

revoke all on function public.student_email_matches(text, text) from public;
grant execute on function public.student_email_matches(text, text) to anon, authenticated;

-- 5) Delete one student completely: the login and every row that cascades from
--    it (profile, results, progress, notes, bookings, codes...). Admin only,
--    never an admin account, never the caller's own account.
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

  -- live_attendance.recorded_by has no cascade rule; clear it so the delete
  -- cannot fail on a student who once recorded attendance.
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
