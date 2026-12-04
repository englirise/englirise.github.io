-- Englirise: (17) optional admin approval for new signups (default OFF), plus hardening.
-- Apply in the Supabase SQL editor in the same step the matching frontend is published.
-- Existing students stay approved. Registration stays open. No anon access.

alter table public.profiles add column if not exists approved boolean not null default true;

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default 'false'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
drop policy if exists "Admins manage settings" on public.app_settings;
create policy "Admins manage settings" on public.app_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.app_settings from public, anon;
grant select, insert, update on public.app_settings to authenticated;
insert into public.app_settings (key, value) values ('require_approval', 'false'::jsonb) on conflict (key) do nothing;

-- New signups: approved unless the admin switched approval on.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path to ''
as $function$
begin
  insert into public.profiles (id, full_name, grade, approved)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when new.raw_user_meta_data ->> 'grade' in ('grade10','grade11','grade12') then new.raw_user_meta_data ->> 'grade' else null end,
    not coalesce((select (s.value #>> '{}') = 'true' from public.app_settings s where s.key = 'require_approval'), false)
  ) on conflict (id) do nothing;
  return new;
end;
$function$;

-- Only an admin can change the approved flag.
create or replace function public.protect_profile_approved() returns trigger
language plpgsql set search_path to 'pg_catalog'
as $function$
begin
  if new.approved is distinct from old.approved and not public.is_admin() then
    raise exception 'Approval can only be changed by an admin';
  end if;
  return new;
end
$function$;
drop trigger if exists protect_approved on public.profiles;
create trigger protect_approved before update on public.profiles for each row execute function public.protect_profile_approved();

create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path to 'public', 'pg_temp'
as $$ select coalesce((select p.approved from public.profiles p where p.id = auth.uid()), false) $$;
revoke all on function public.is_approved() from public, anon;
grant execute on function public.is_approved() to authenticated;

-- Database-level gate: unapproved students cannot read lessons, files, exams or assignments.
do $do$
declare t text;
begin
  foreach t in array array['lessons','lesson_files','lesson_quiz_questions','exams','exam_questions','assignments'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists "Approved students only" on public.%I', t);
      execute format('create policy "Approved students only" on public.%I as restrictive for select to authenticated using (public.is_admin() or public.is_approved())', t);
    end if;
  end loop;
end
$do$;

create or replace function public.practice_unit_questions(p_grade text, p_unit integer)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_uid uuid := auth.uid();
  v_admin boolean;
  v_res jsonb;
begin
  if v_uid is null then
    raise exception using errcode = '42501', message = 'auth_required';
  end if;
  v_admin := public.is_admin();
  if not (v_admin or public.is_approved()) then
    raise exception using errcode = '42501', message = 'not_approved';
  end if;
  if not (v_admin or exists (select 1 from public.profiles p where p.id = v_uid and p.grade = p_grade)) then
    raise exception using errcode = '42501', message = 'grade_not_allowed';
  end if;
  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into v_res from (
    select q.id, q.question, q.options, a.correct_index
      from public.lesson_quiz_questions q
      join public.lesson_quiz_answers a on a.question_id = q.id
      join public.lessons l on l.id = q.lesson_id
      join public.courses c on c.id = l.course_id
     where l.published and c.published and l.unit = p_unit and c.grade = p_grade
       and (v_admin or c.requires_code = false
            or exists (select 1 from public.course_access ca where ca.user_id = v_uid and ca.course_id = c.id))
     order by random()
     limit 10
  ) x;
  return v_res;
end;
$function$;
revoke all on function public.practice_unit_questions(text, integer) from public, anon;
grant execute on function public.practice_unit_questions(text, integer) to authenticated;

-- Tighten: the lesson_files admin policy was granted to public; make it authenticated only.
drop policy if exists "Admin manages lesson files" on public.lesson_files;

-- Hardening: remove the Supabase-default TRUNCATE, REFERENCES and TRIGGER privileges from anon.
do $do$
declare r record;
begin
  for r in select schemaname, tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, references, trigger on %I.%I from anon', r.schemaname, r.tablename);
  end loop;
end
$do$;
alter default privileges in schema public revoke truncate, references, trigger on tables from anon;
