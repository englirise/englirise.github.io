-- Englirise: spaced mistakes review, course certificates, parent report log.
-- How to run: Supabase > SQL Editor > New query > paste this whole file > Run.
-- Safe to run twice. Only adds new tables and new functions. No existing table,
-- column, row or policy is changed or dropped.
-- Rollback: supabase_review_certificates_rollback.sql

-- ============================================================
-- 1) review_items: the student's personal review queue.
--    Fed from lesson-quiz mistakes (mistake_notebook) and exam mistakes
--    (exam_attempt_answers), then re-asked on a spaced schedule:
--    right once = back in 1 day, twice = 3 days, three in a row = mastered.
--    Wrong = back in 10 minutes with the streak reset.
-- ============================================================
create table if not exists public.review_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null default 'lesson' check (source in ('lesson', 'exam')),
  ref_id uuid,
  question text not null,
  options jsonb not null,
  correct_index integer not null,
  wrong_count integer not null default 1,
  streak integer not null default 0,
  due_at timestamptz not null default now(),
  last_answer_at timestamptz,
  source_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  item_key text not null
);

create unique index if not exists review_items_user_key_uidx
  on public.review_items (user_id, item_key);
create index if not exists review_items_due_idx
  on public.review_items (user_id, due_at);

alter table public.review_items enable row level security;
revoke all on public.review_items from anon;
grant select on public.review_items to authenticated;

drop policy if exists "Students read own review items" on public.review_items;
create policy "Students read own review items"
on public.review_items for select to authenticated
using (user_id = auth.uid() or public.is_admin());

-- Build/refresh the queue for the signed-in student. Correctness is never taken
-- from the browser: it is copied from the stored quiz/exam answers.
create or replace function public.review_sync()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_uid uuid := auth.uid();
  v_due integer;
begin
  if v_uid is null then
    raise exception using errcode = '42501', message = 'login_required';
  end if;

  -- Lesson-quiz mistakes still sitting unreviewed in the notebook.
  insert into public.review_items
    (user_id, source, ref_id, question, options, correct_index, wrong_count, due_at, source_at, item_key)
  select v_uid, 'lesson', m.id, m.question, m.options, m.correct_index, 1, now(), m.created_at,
         md5(coalesce(m.question, '') || '|' || coalesce(m.options::text, ''))
    from public.mistake_notebook m
   where m.user_id = v_uid
     and m.reviewed = false
     and jsonb_typeof(m.options) = 'array'
     and jsonb_array_length(m.options) > 1
     and m.correct_index is not null
  on conflict (user_id, item_key) do update
     set wrong_count = case when excluded.source_at > review_items.source_at
                            then review_items.wrong_count + 1
                            else review_items.wrong_count end,
         source_at = greatest(review_items.source_at, excluded.source_at);

  -- Exam questions the student answered wrong.
  insert into public.review_items
    (user_id, source, ref_id, question, options, correct_index, wrong_count, due_at, source_at, item_key)
  select v_uid, 'exam', q.id, q.question, q.options, k.correct_index, 1, now(), a.created_at,
         md5(coalesce(q.question, '') || '|' || coalesce(q.options::text, ''))
    from public.exam_attempt_answers a
    join public.exam_questions q on q.id = a.question_id
    join public.exam_answers k on k.question_id = q.id
   where a.user_id = v_uid
     and a.is_correct = false
     and jsonb_typeof(q.options) = 'array'
     and jsonb_array_length(q.options) > 1
     and k.correct_index is not null
  on conflict (user_id, item_key) do update
     set wrong_count = case when excluded.source_at > review_items.source_at
                            then review_items.wrong_count + 1
                            else review_items.wrong_count end,
         source_at = greatest(review_items.source_at, excluded.source_at);

  select count(*)::int into v_due
    from public.review_items
   where user_id = v_uid and due_at <= now() and streak < 3;
  return v_due;
end;
$function$;

revoke all on function public.review_sync() from public, anon;
grant execute on function public.review_sync() to authenticated;

-- One answer in a review session. Returns whether it was right, the new streak
-- and when the item comes back. The correct index is read here, never sent out
-- before the student answers.
create or replace function public.review_answer(p_id uuid, p_choice integer)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_uid uuid := auth.uid();
  v_row public.review_items%rowtype;
  v_ok boolean;
  v_streak integer;
  v_due timestamptz;
  v_mastered boolean := false;
begin
  if v_uid is null then
    raise exception using errcode = '42501', message = 'login_required';
  end if;
  if p_choice is null or p_choice < 0 then
    raise exception using errcode = '22023', message = 'bad_choice';
  end if;

  select * into v_row from public.review_items where id = p_id and user_id = v_uid;
  if not found then
    raise exception using errcode = '42501', message = 'not_yours';
  end if;

  v_ok := (p_choice = v_row.correct_index);
  if v_ok then
    v_streak := v_row.streak + 1;
    if v_streak >= 3 then
      v_mastered := true;
      v_due := now() + interval '30 days';
    elsif v_streak = 1 then
      v_due := now() + interval '1 day';
    else
      v_due := now() + interval '3 days';
    end if;
  else
    v_streak := 0;
    v_due := now() + interval '10 minutes';
  end if;

  update public.review_items
     set streak = v_streak,
         due_at = v_due,
         last_answer_at = now()
   where id = p_id;

  return jsonb_build_object(
    'correct', v_ok,
    'correct_index', v_row.correct_index,
    'streak', v_streak,
    'mastered', v_mastered,
    'due_at', v_due
  );
end;
$function$;

revoke all on function public.review_answer(uuid, integer) from public, anon;
grant execute on function public.review_answer(uuid, integer) to authenticated;

-- ============================================================
-- 2) certificates: one row per student per course, with a serial number
--    that anyone can check on verify.html.
-- ============================================================
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  student_name text not null,
  course_title text not null,
  serial text not null unique,
  lessons_total integer not null default 0,
  issued_at timestamptz not null default now(),
  revoked boolean not null default false,
  unique (student_id, course_id)
);

alter table public.certificates enable row level security;
revoke all on public.certificates from anon;
grant select on public.certificates to authenticated;

drop policy if exists "Students read own certificates" on public.certificates;
create policy "Students read own certificates"
on public.certificates for select to authenticated
using (student_id = auth.uid() or public.is_admin());

-- Issue (or return the existing) certificate for the signed-in student.
-- The completion check runs here, on the server: every published lesson of the
-- course must have a lesson_progress row for this student.
create or replace function public.issue_certificate(p_course_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_uid uuid := auth.uid();
  v_total integer;
  v_done integer;
  v_course public.courses%rowtype;
  v_name text;
  v_row public.certificates%rowtype;
  v_serial text;
begin
  if v_uid is null then
    raise exception using errcode = '42501', message = 'login_required';
  end if;

  select * into v_course from public.courses where id = p_course_id;
  if not found then
    raise exception using errcode = '22023', message = 'course_not_found';
  end if;

  select count(*)::int into v_total
    from public.lessons l
   where l.course_id = p_course_id and l.published = true;

  select count(*)::int into v_done
    from public.lessons l
    join public.lesson_progress p on p.lesson_id = l.id and p.user_id = v_uid
   where l.course_id = p_course_id and l.published = true;

  if v_total = 0 or v_done < v_total then
    return jsonb_build_object('ok', false, 'reason', 'not_complete', 'done', v_done, 'total', v_total);
  end if;

  select coalesce(nullif(trim(p.full_name), ''), 'طالب Englirise') into v_name
    from public.profiles p where p.id = v_uid;
  if v_name is null then v_name := 'طالب Englirise'; end if;

  select * into v_row from public.certificates where student_id = v_uid and course_id = p_course_id;
  if found then
    return jsonb_build_object('ok', true, 'serial', v_row.serial, 'issued_at', v_row.issued_at,
                              'student_name', v_row.student_name, 'course_title', v_row.course_title,
                              'lessons_total', v_row.lessons_total, 'existing', true);
  end if;

  v_serial := 'EG-' || to_char(now(), 'YY') || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));

  insert into public.certificates (student_id, course_id, student_name, course_title, serial, lessons_total)
  values (v_uid, p_course_id, v_name, v_course.title, v_serial, v_total)
  returning * into v_row;

  return jsonb_build_object('ok', true, 'serial', v_row.serial, 'issued_at', v_row.issued_at,
                            'student_name', v_row.student_name, 'course_title', v_row.course_title,
                            'lessons_total', v_row.lessons_total, 'existing', false);
end;
$function$;

revoke all on function public.issue_certificate(uuid) from public, anon;
grant execute on function public.issue_certificate(uuid) to authenticated;

-- Public check used by verify.html. Returns only what is printed on the
-- certificate: name, course, date, and whether it is still valid.
create or replace function public.verify_certificate(p_serial text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $function$
declare
  v_row public.certificates%rowtype;
begin
  if p_serial is null or length(trim(p_serial)) < 4 then
    return jsonb_build_object('found', false);
  end if;
  select * into v_row from public.certificates
   where upper(serial) = upper(trim(p_serial)) limit 1;
  if not found then
    return jsonb_build_object('found', false);
  end if;
  return jsonb_build_object(
    'found', true,
    'valid', not v_row.revoked,
    'student_name', v_row.student_name,
    'course_title', v_row.course_title,
    'issued_at', v_row.issued_at,
    'serial', v_row.serial
  );
end;
$function$;

revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;

-- ============================================================
-- 3) parent_report_log: the teacher's own record of which parent reports
--    already went out, so the same week is not sent twice.
--    Nothing is sent by the site.
-- ============================================================
create table if not exists public.parent_report_log (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  week_start date not null,
  sent_at timestamptz not null default now(),
  sent_by uuid default auth.uid(),
  unique (student_id, week_start)
);

alter table public.parent_report_log enable row level security;
revoke all on public.parent_report_log from anon;
grant select, insert, delete on public.parent_report_log to authenticated;

drop policy if exists "Admins manage parent report log" on public.parent_report_log;
create policy "Admins manage parent report log"
on public.parent_report_log for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Weekly summary for the parent link (parent.html). Read-only.
-- Returns only numbers and titles: no phone numbers, no other students.
create or replace function public.parent_week(p_token uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $function$
declare
  v_uid uuid;
  v_start timestamptz;
begin
  if p_token is null then return null; end if;
  select pl.user_id into v_uid
    from public.parent_links pl
   where pl.token = p_token and pl.active = true;
  if v_uid is null then return null; end if;

  v_start := date_trunc('day', now()) - interval '6 days';

  return jsonb_build_object(
    'from', v_start,
    'lessons_done', (
      select count(*)::int from public.lesson_progress p
       where p.user_id = v_uid and p.completed_at >= v_start
    ),
    'exams', coalesce((
      select jsonb_agg(jsonb_build_object(
               'title', e.title,
               'date', r.created_at,
               'score', r.score,
               'total', r.total,
               'percent', case when r.total > 0 then round(r.score * 100.0 / r.total) else null end
             ) order by r.created_at desc)
        from public.exam_results r
        left join public.exams e on e.id = r.exam_id
       where r.user_id = v_uid and r.created_at >= v_start
    ), '[]'::jsonb),
    'attendance', (
      select jsonb_build_object(
               'present', count(*) filter (where a.status = 'present'),
               'absent', count(*) filter (where a.status = 'absent'),
               'excused', count(*) filter (where a.status = 'excused')
             )
        from public.live_attendance a
        join public.live_sessions s on s.id = a.session_id
       where a.user_id = v_uid and s.starts_at >= v_start
    ),
    'wrong_questions', (
      select count(*)::int from public.exam_attempt_answers x
       where x.user_id = v_uid and x.is_correct = false and x.created_at >= v_start
    ),
    'review_due', (
      select count(*)::int from public.review_items ri
       where ri.user_id = v_uid and ri.due_at <= now() and ri.streak < 3
    )
  );
end;
$function$;

revoke all on function public.parent_week(uuid) from public;
grant execute on function public.parent_week(uuid) to anon, authenticated;

-- Check after running (optional):
-- select count(*) from public.review_items;
-- select count(*) from public.certificates;
-- select count(*) from public.parent_report_log;
