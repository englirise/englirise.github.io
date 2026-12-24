-- التثبيت: كورس بيتولّد من غلطات الطالب نفسه (4 أسابيع + نتيجة إتقان).
-- مفيش محتوى جديد: كل الأسئلة بتيجي من review_items اللي review_sync بيجمعها
-- من mistake_notebook. الجدول الجديد بيحفظ تقدّم الطالب في التثبيت بس.
-- RLS: كل طالب بيشوف صفوفه هو بس (select/insert/update على user_id = auth.uid()).

create table if not exists public.consolidation_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  week_no smallint not null check (week_no between 1 and 4),
  total_count int not null default 0,
  closed_count int not null default 0,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (user_id, course_id, week_no)
);

alter table public.consolidation_runs enable row level security;

drop policy if exists consolidation_runs_select on public.consolidation_runs;
drop policy if exists consolidation_runs_insert on public.consolidation_runs;
drop policy if exists consolidation_runs_update on public.consolidation_runs;

create policy consolidation_runs_select on public.consolidation_runs
  for select using (user_id = auth.uid());
create policy consolidation_runs_insert on public.consolidation_runs
  for insert with check (user_id = auth.uid());
create policy consolidation_runs_update on public.consolidation_runs
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update on public.consolidation_runs to authenticated;

-- ---------------------------------------------------------------------------
-- خطة التثبيت: الأسابيع الأربعة من غلطات الطالب في الكورس ده.
-- ---------------------------------------------------------------------------
create or replace function public.consolidation_plan(p_course_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $fn$
declare
  v_uid uuid := auth.uid();
  v_lessons uuid[];
  v_total int := 0;
  v_done_lessons int := 0;
  v_weeks jsonb := '[]'::jsonb;
  v_items jsonb;
  w int;
  per_week constant int := 8;
  v_min constant int := 8;
begin
  if v_uid is null then
    return jsonb_build_object('eligible', false, 'reason', 'no_session', 'weeks', '[]'::jsonb);
  end if;

  select coalesce(array_agg(id), '{}'::uuid[]) into v_lessons
  from public.lessons where course_id = p_course_id;

  select count(*) into v_done_lessons
  from public.lesson_progress lp
  where lp.user_id = v_uid and lp.lesson_id = any(v_lessons);

  /* مخزون التثبيت: غلطات دروس الكورس + غلطات امتحانات نفس الصف. */
  select count(*) into v_total
  from public.review_items ri
  where ri.user_id = v_uid
    and (ri.ref_id = any(v_lessons)
         or ri.ref_id in (select e.id from public.exams e
                          join public.courses c on c.grade = e.grade
                          where c.id = p_course_id));

  if v_done_lessons = 0 then
    return jsonb_build_object('eligible', false, 'reason', 'not_started',
                              'total_mistakes', v_total, 'weeks', '[]'::jsonb);
  end if;
  if v_total < v_min then
    return jsonb_build_object('eligible', false, 'reason', 'not_enough',
                              'total_mistakes', v_total, 'min', v_min, 'weeks', '[]'::jsonb);
  end if;

  /* الأسبوع = شريحة ثابتة من المخزون (8 أسئلة لكل أسبوع) بترتيب الإنشاء، مش
     بترتيب الاستحقاق: لو رتّبنا بحاجة بتتغيّر مع الإجابات (due_at / wrong_count)
     الشرائح بتتحرك بعد كل تسليم والسؤال الواحد بيظهر في أسبوعين. الترتيب هنا
     ثابت، فكل غلطة بتظهر في أسبوع واحد بس، والمراجعة المتباعدة بتحصل في
     review_due بتاع الموقع. */
  for w in 1..4 loop
    select coalesce(jsonb_agg(x.obj order by x.rn), '[]'::jsonb) into v_items
    from (
      select y.rn, y.obj from (
        select row_number() over (
                 order by ri.created_at, ri.item_key
               ) as rn,
               jsonb_build_object(
                 'k', ri.item_key,
                 'q', ri.question,
                 'o', ri.options,
                 'c', ri.correct_index,
                 'w', ri.wrong_count,
                 'due', ri.due_at
               ) as obj
        from public.review_items ri
        where ri.user_id = v_uid
          and (ri.ref_id = any(v_lessons)
               or ri.ref_id in (select e.id from public.exams e
                                join public.courses c on c.grade = e.grade
                                where c.id = p_course_id))
      ) y
      where y.rn > (w - 1) * per_week and y.rn <= w * per_week
    ) x;

    v_weeks := v_weeks || jsonb_build_array(jsonb_build_object(
      'week', w,
      'items', v_items,
      'total', coalesce(jsonb_array_length(v_items), 0),
      'closed', coalesce((select r.closed_count from public.consolidation_runs r
                          where r.user_id = v_uid and r.course_id = p_course_id and r.week_no = w), 0),
      'done', exists (select 1 from public.consolidation_runs r
                      where r.user_id = v_uid and r.course_id = p_course_id and r.week_no = w
                        and r.completed_at is not null)
    ));
  end loop;

  return jsonb_build_object('eligible', true, 'reason', null,
                            'total_mistakes', v_total, 'done_lessons', v_done_lessons,
                            'weeks', v_weeks);
end;
$fn$;

-- ---------------------------------------------------------------------------
-- تسليم أسبوع: بيسجّل الإجابات في review_items ويحسب اللي اتقفل.
-- ---------------------------------------------------------------------------
-- security definer لأن authenticated مالوش UPDATE على review_items (الموقع كله
-- بيقرا ويكتب من RPCs). الدالة بتشتغل على صفوف صاحب الجلسة بس (user_id = auth.uid())
-- وبتقارن الإجابة بـ correct_index المخزّن، فمفيش عميل بيحدد صح أو غلط بنفسه.
create or replace function public.consolidation_submit(p_course_id uuid, p_week smallint, p_results jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_uid uuid := auth.uid();
  v_rec record;
  v_total int := 0;
  v_closed int := 0;
  v_ok boolean;
begin
  if v_uid is null then raise exception 'consolidation_submit: no session'; end if;
  if p_week is null or p_week < 1 or p_week > 4 then raise exception 'consolidation_submit: bad week'; end if;
  if p_results is null or jsonb_typeof(p_results) <> 'array' then raise exception 'consolidation_submit: bad results'; end if;

  /* الصح والغلط بيتحدد هنا من correct_index المخزّن، مش من العميل:
     العميل بيبعت اللي اختاره (idx) والسيرفر بيقارن. */
  for v_rec in select value from jsonb_array_elements(p_results) loop
    update public.review_items ri
       set streak = case when coalesce((v_rec.value->>'idx')::int, -1) = ri.correct_index
                         then coalesce(ri.streak, 0) + 1 else 0 end,
           wrong_count = case when coalesce((v_rec.value->>'idx')::int, -1) = ri.correct_index
                              then ri.wrong_count else coalesce(ri.wrong_count, 0) + 1 end,
           last_answer_at = now(),
           due_at = now() + (case when coalesce((v_rec.value->>'idx')::int, -1) = ri.correct_index
                                  then make_interval(days => 3 + 3 * least(coalesce(ri.streak, 0), 4))
                                  else interval '1 day' end)
     where ri.user_id = v_uid and ri.item_key = (v_rec.value->>'k')
     returning (coalesce((v_rec.value->>'idx')::int, -1) = ri.correct_index) into v_ok;
    if found then
      v_total := v_total + 1;
      if coalesce(v_ok, false) then v_closed := v_closed + 1; end if;
    end if;
  end loop;

  insert into public.consolidation_runs as r (user_id, course_id, week_no, total_count, closed_count, completed_at)
  values (v_uid, p_course_id, p_week, v_total, v_closed, now())
  on conflict (user_id, course_id, week_no) do update
    set total_count = greatest(r.total_count, excluded.total_count),
        closed_count = excluded.closed_count,
        completed_at = now();

  return jsonb_build_object('ok', true, 'week', p_week, 'total', v_total, 'closed', v_closed);
end;
$fn$;

-- ---------------------------------------------------------------------------
-- نتيجة التثبيت: نسبة الغلطات اللي اتقفلت + استحقاق شهادة الإتقان.
-- ---------------------------------------------------------------------------
create or replace function public.consolidation_summary(p_course_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $fn$
declare
  v_uid uuid := auth.uid();
  v_weeks_done int := 0;
  v_total int := 0;
  v_closed int := 0;
  v_still int := 0;
  v_items_total int := 0;
  v_weeks_needed int := 0;
  v_pct int := 0;
begin
  if v_uid is null then return jsonb_build_object('ok', false); end if;

  select count(*), coalesce(sum(total_count), 0), coalesce(sum(closed_count), 0)
    into v_weeks_done, v_total, v_closed
  from public.consolidation_runs
  where user_id = v_uid and course_id = p_course_id and completed_at is not null;

  /* نفس نطاق الخطة بالظبط: غلطات دروس الكورس + غلطات امتحانات نفس الصف. */
  select count(*) filter (where coalesce(ri.streak, 0) = 0), count(*)
    into v_still, v_items_total
  from public.review_items ri
  where ri.user_id = v_uid
    and (ri.ref_id in (select id from public.lessons where course_id = p_course_id)
         or ri.ref_id in (select e.id from public.exams e
                          join public.courses c on c.grade = e.grade
                          where c.id = p_course_id));

  /* عدد الأسابيع اللي فيها أسئلة فعلًا — الإتقان مش مستني 4 أسابيع لو الطالب
     عنده غلطات على قد أسبوعين. */
  v_weeks_needed := least(4, greatest(0, ceil(v_items_total / 8.0)::int));

  if v_total > 0 then v_pct := round(100.0 * v_closed / v_total); end if;

  return jsonb_build_object(
    'ok', true,
    'weeks_done', v_weeks_done,
    'weeks_needed', v_weeks_needed,
    'answered', v_total,
    'closed', v_closed,
    'pct', v_pct,
    'still_open', v_still,
    'mastery', (v_weeks_needed > 0 and v_weeks_done >= v_weeks_needed and v_pct >= 80)
  );
end;
$fn$;

revoke all on function public.consolidation_plan(uuid) from public;
revoke all on function public.consolidation_submit(uuid, smallint, jsonb) from public;
revoke all on function public.consolidation_summary(uuid) from public;
grant execute on function public.consolidation_plan(uuid) to authenticated;
grant execute on function public.consolidation_submit(uuid, smallint, jsonb) to authenticated;
grant execute on function public.consolidation_summary(uuid) to authenticated;

-- rollback:
--   drop function if exists public.consolidation_plan(uuid);
--   drop function if exists public.consolidation_submit(uuid, smallint, jsonb);
--   drop function if exists public.consolidation_summary(uuid);
--   drop table if exists public.consolidation_runs;
