-- Englirise: teaching-assistant permissions, audit log and homework-grading hardening.
-- Created 2026-12-05 for Kareem's review. ADDITIVE and idempotent:
--   * every new policy is OR'ed with the existing admin policies, so full admin access is unchanged;
--   * nothing here changes what a student can see;
--   * it only takes effect for an account once the teacher grants that account an area.
-- Rollback: supabase_assistant_permissions_rollback.sql
--
-- Areas: lessons (الدروس), exams (الامتحانات), homework (الواجبات), students (الطلاب), reports (التقارير)

-- ---------------------------------------------------------------------------
-- 1) Who holds which area
-- ---------------------------------------------------------------------------
create table if not exists public.assistant_areas (
  user_id uuid not null references auth.users(id) on delete cascade,
  area text not null check (area in ('lessons','exams','homework','students','reports')),
  granted_by uuid,
  granted_at timestamptz not null default now(),
  primary key (user_id, area)
);

alter table public.assistant_areas enable row level security;
revoke all on public.assistant_areas from anon;
grant select on public.assistant_areas to authenticated;

-- Writes go only through public.set_assistant_area() (admin only), so there are
-- deliberately no insert/update/delete policies on this table.
drop policy if exists "Admins read assistant areas" on public.assistant_areas;
create policy "Admins read assistant areas"
on public.assistant_areas for select to authenticated
using (public.is_admin());

drop policy if exists "Assistants read own areas" on public.assistant_areas;
create policy "Assistants read own areas"
on public.assistant_areas for select to authenticated
using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 2) Helpers the policies and the client rely on
-- ---------------------------------------------------------------------------
create or replace function public.has_area(p_area text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.is_admin()
      or exists (
        select 1 from public.assistant_areas aa
        where aa.user_id = auth.uid() and aa.area = p_area
      );
$$;
revoke all on function public.has_area(text) from public, anon;
grant execute on function public.has_area(text) to authenticated;

-- True for the teacher and for any assistant holding at least one area.
create or replace function public.am_staff()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.is_admin()
      or exists (select 1 from public.assistant_areas aa where aa.user_id = auth.uid());
$$;
revoke all on function public.am_staff() from public, anon;
grant execute on function public.am_staff() to authenticated;

-- One call the panel makes on load: who am I and what may I touch.
create or replace function public.my_permissions()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'role', case
              when public.is_admin() then 'admin'
              when exists (select 1 from public.assistant_areas aa where aa.user_id = auth.uid()) then 'assistant'
              else 'student'
            end,
    'areas', coalesce(
      (select jsonb_agg(aa.area order by aa.area) from public.assistant_areas aa where aa.user_id = auth.uid()),
      '[]'::jsonb
    )
  );
$$;
revoke all on function public.my_permissions() from public, anon;
grant execute on function public.my_permissions() to authenticated;

-- ---------------------------------------------------------------------------
-- 3) Audit log: who did what, when
-- ---------------------------------------------------------------------------
create table if not exists public.audit_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  actor_role text,
  area text,
  action text not null,
  table_name text,
  record_id text,
  details jsonb
);
create index if not exists audit_log_at_idx on public.audit_log (at desc);
create index if not exists audit_log_actor_idx on public.audit_log (actor_id, at desc);

alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon;
grant select on public.audit_log to authenticated;

-- Rows are written only by the trigger below (security definer), never by the client.
drop policy if exists "Admins read audit log" on public.audit_log;
create policy "Admins read audit log"
on public.audit_log for select to authenticated
using (public.is_admin());

drop policy if exists "Report assistants read audit log" on public.audit_log;
create policy "Report assistants read audit log"
on public.audit_log for select to authenticated
using (public.has_area('reports'));

drop policy if exists "Assistants read own audit rows" on public.audit_log;
create policy "Assistants read own audit rows"
on public.audit_log for select to authenticated
using (actor_id = auth.uid());

create or replace function public.audit_row()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_role text;
  v_area text;
  v_rid text;
  v_rec jsonb;
  v_old jsonb;
  v_new jsonb;
  v_changed text[] := '{}';
  v_details jsonb;
  k text;
  v_whitelist text[] := array[
    'score','feedback','graded_at','stars','published','grade','approved','full_name','title',
    'due_at','question','correct_index','youtube_url','unit','description','parent_phone','body','kind'
  ];
begin
  -- Only staff actions are logged; a student editing their own profile is not.
  if v_actor is null or not public.am_staff() then
    return null;
  end if;

  v_role := case when public.is_admin() then 'admin' else 'assistant' end;
  v_area := case TG_TABLE_NAME
    when 'courses' then 'lessons'
    when 'lessons' then 'lessons'
    when 'weekly_lesson_plan' then 'lessons'
    when 'course_codes' then 'lessons'
    when 'exams' then 'exams'
    when 'exam_questions' then 'exams'
    when 'exam_answers' then 'exams'
    when 'exam_question_bank' then 'exams'
    when 'exam_results' then 'exams'
    when 'assignments' then 'homework'
    when 'assignment_submissions' then 'homework'
    when 'writing_submissions' then 'homework'
    when 'profiles' then 'students'
    when 'lesson_progress' then 'students'
    when 'parent_contacts' then 'students'
    else 'reports'
  end;

  if TG_OP = 'UPDATE' then
    v_old := to_jsonb(OLD);
    v_new := to_jsonb(NEW);
    for k in select jsonb_object_keys(v_new) loop
      if (v_old -> k) is distinct from (v_new -> k) then
        v_changed := v_changed || k;
      end if;
    end loop;
    if array_length(v_changed, 1) is null then
      return null;                       -- nothing actually changed
    end if;
    select coalesce(jsonb_object_agg(
             kk, jsonb_build_object(
                   'from', left(coalesce(v_old ->> kk, ''), 200),
                   'to',   left(coalesce(v_new ->> kk, ''), 200)
                 )), '{}'::jsonb)
      into v_details
      from unnest(v_changed) kk
     where kk = any (v_whitelist);
    v_details := jsonb_build_object('changed', to_jsonb(v_changed)) || coalesce(v_details, '{}'::jsonb);
    v_rec := v_new;
  elsif TG_OP = 'DELETE' then
    v_rec := to_jsonb(OLD);
    v_details := jsonb_build_object('deleted', true);
  else
    v_rec := to_jsonb(NEW);
    v_details := jsonb_build_object('created', true);
  end if;

  v_rid := coalesce(v_rec ->> 'id', v_rec ->> 'user_id', v_rec ->> 'code', '');

  insert into public.audit_log (actor_id, actor_role, area, action, table_name, record_id, details)
  values (v_actor, v_role, v_area, lower(TG_OP), TG_TABLE_NAME, v_rid, v_details);

  return null;
end;
$$;
revoke all on function public.audit_row() from public, anon;

-- Attach the log to the tables where a wrong or unexplained change matters.
do $$
declare
  t text;
  tables text[] := array[
    'courses','lessons','weekly_lesson_plan','course_codes',
    'exams','exam_questions','exam_answers','exam_question_bank','exam_results',
    'assignments','assignment_submissions','writing_submissions',
    'profiles','lesson_progress','parent_contacts'
  ];
begin
  foreach t in array tables loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists audit_row_trg on public.%I', t);
      execute format(
        'create trigger audit_row_trg after insert or update or delete on public.%I for each row execute function public.audit_row()', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 4) Server-side enforcement per area
--    New policies sit beside the existing admin ones (Postgres ORs them), so
--    the teacher keeps exactly the access he has today.
-- ---------------------------------------------------------------------------
do $$
declare
  spec record;
  pol text;
begin
  for spec in
    select * from (values
      -- area,      table,                  writable
      ('lessons',  'courses',               true),
      ('lessons',  'lessons',               true),
      ('lessons',  'weekly_lesson_plan',    true),
      ('lessons',  'course_codes',          true),
      ('lessons',  'course_groups',         true),
      ('lessons',  'practice_files',        true),
      ('lessons',  'live_sessions',         true),
      ('exams',    'exams',                 true),
      ('exams',    'exam_questions',        true),
      ('exams',    'exam_answers',          true),
      ('exams',    'exam_question_bank',    true),
      ('exams',    'exam_results',          false),
      ('homework', 'assignments',           true),
      ('homework', 'assignment_submissions',true),
      ('homework', 'writing_submissions',   true),
      ('students', 'parent_contacts',       true),
      ('students', 'profiles',              false),
      ('students', 'lesson_progress',       false),
      ('reports',  'profiles',              false),
      ('reports',  'lesson_progress',       false),
      ('reports',  'exam_results',          false),
      ('reports',  'assignment_submissions',false),
      ('reports',  'writing_submissions',   false),
      ('reports',  'suggestions',           false),
      ('reports',  'lesson_ratings',        false),
      ('reports',  'parent_contacts',       false)
    ) as v(area, tbl, writable)
  loop
    if to_regclass('public.' || spec.tbl) is not null then
      pol := 'Assistant ' || spec.area || ' access to ' || spec.tbl;
      execute format('drop policy if exists %I on public.%I', pol, spec.tbl);
      if spec.writable then
        execute format(
          'create policy %I on public.%I for all to authenticated using (public.has_area(%L)) with check (public.has_area(%L))',
          pol, spec.tbl, spec.area, spec.area);
      else
        execute format(
          'create policy %I on public.%I for select to authenticated using (public.has_area(%L))',
          pol, spec.tbl, spec.area);
      end if;
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 5) Granting and revoking (teacher only)
-- ---------------------------------------------------------------------------
create or replace function public.list_assistants()
returns table (user_id uuid, full_name text, phone text, areas text[], granted_at timestamptz)
language plpgsql
security definer
stable
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed';
  end if;
  return query
    select a.user_id,
           coalesce(p.full_name, ''),
           coalesce((select u.email::text from auth.users u where u.id = a.user_id), ''),
           array_agg(a.area order by a.area),
           min(a.granted_at)
      from public.assistant_areas a
      left join public.profiles p on p.id = a.user_id
     group by a.user_id, p.full_name
     order by min(a.granted_at);
end;
$$;
revoke all on function public.list_assistants() from public, anon;
grant execute on function public.list_assistants() to authenticated;

create or replace function public.set_assistant_area(p_user uuid, p_area text, p_on boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed';
  end if;
  if p_area is null or p_area not in ('lessons','exams','homework','students','reports') then
    raise exception 'bad area';
  end if;
  if p_user = auth.uid() then
    raise exception 'the teacher already has full access';
  end if;

  if p_on then
    insert into public.assistant_areas (user_id, area, granted_by)
    values (p_user, p_area, auth.uid())
    on conflict (user_id, area) do nothing;
  else
    delete from public.assistant_areas where user_id = p_user and area = p_area;
  end if;

  insert into public.audit_log (actor_id, actor_role, area, action, table_name, record_id, details)
  values (auth.uid(), 'admin', 'access',
          case when p_on then 'grant' else 'revoke' end,
          'assistant_areas', p_user::text,
          jsonb_build_object('area', p_area));
end;
$$;
revoke all on function public.set_assistant_area(uuid, text, boolean) from public, anon;
grant execute on function public.set_assistant_area(uuid, text, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 6) Homework grading: same behaviour, but paged and audited
--    (the old version silently capped the list at 100 rows)
-- ---------------------------------------------------------------------------
drop function if exists public.assistant_submissions();

create or replace function public.assistant_submissions(p_limit integer default 50, p_offset integer default 0)
returns table (
  id uuid,
  assignment_title text,
  first_name text,
  answer_text text,
  has_file boolean,
  score numeric,
  feedback text,
  submitted_at timestamptz,
  total_count bigint
)
language plpgsql
security definer
stable
set search_path = public, pg_temp
as $$
begin
  if not public.has_area('homework') then
    raise exception 'not allowed';
  end if;
  return query
    select s.id,
           a.title::text,
           split_part(coalesce(p.full_name, ''), ' ', 1),
           s.answer_text::text,
           (s.storage_path is not null),
           s.score::numeric,
           s.feedback::text,
           s.submitted_at,
           count(*) over ()
      from public.assignment_submissions s
      join public.assignments a on a.id = s.assignment_id
      left join public.profiles p on p.id = s.user_id
     order by s.graded_at is not null, s.submitted_at desc
     limit greatest(1, least(coalesce(p_limit, 50), 200))
    offset greatest(0, coalesce(p_offset, 0));
end;
$$;
revoke all on function public.assistant_submissions(integer, integer) from public, anon;
grant execute on function public.assistant_submissions(integer, integer) to authenticated;

create or replace function public.assistant_grade(p_id uuid, p_score numeric, p_feedback text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.has_area('homework') then
    raise exception 'not allowed';
  end if;
  if p_score is null or p_score < 0 or p_score > 100 then
    raise exception 'bad score';
  end if;
  update public.assignment_submissions
     set score = p_score,
         feedback = nullif(left(btrim(coalesce(p_feedback, '')), 2000), ''),
         graded_at = now()
   where id = p_id;
end;
$$;
revoke all on function public.assistant_grade(uuid, numeric, text) from public, anon;
grant execute on function public.assistant_grade(uuid, numeric, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 7) Read the log from the panel (paged, newest first)
-- ---------------------------------------------------------------------------
create or replace function public.audit_recent(p_limit integer default 50)
returns table (
  id bigint,
  at timestamptz,
  actor_id uuid,
  actor_name text,
  actor_role text,
  area text,
  action text,
  table_name text,
  record_id text,
  details jsonb
)
language plpgsql
security definer
stable
set search_path = public, pg_temp
as $$
begin
  if not (public.is_admin() or public.has_area('reports') or public.am_staff()) then
    raise exception 'not allowed';
  end if;
  return query
    select l.id, l.at, l.actor_id, coalesce(p.full_name, ''), l.actor_role, l.area,
           l.action, l.table_name, l.record_id, l.details
      from public.audit_log l
      left join public.profiles p on p.id = l.actor_id
     where public.is_admin() or public.has_area('reports') or l.actor_id = auth.uid()
     order by l.at desc
     limit greatest(1, least(coalesce(p_limit, 50), 200));
end;
$$;
revoke all on function public.audit_recent(integer) from public, anon;
grant execute on function public.audit_recent(integer) to authenticated;
