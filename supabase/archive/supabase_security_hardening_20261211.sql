-- Englirise security hardening — 2026-12-11
-- Prevent students from changing their own grade and enforce lesson entitlement
-- inside the SECURITY DEFINER quiz-submission RPC. No application data is changed.

-- The profile UPDATE policy intentionally allows students to edit their own
-- profile fields. This trigger protects grade while preserving admin changes.
create or replace function public.prevent_student_grade_change()
returns trigger
language plpgsql
set search_path = pg_catalog
as $function$
begin
  if new.grade is distinct from old.grade
     and current_user not in ('postgres', 'service_role', 'supabase_admin')
     and not public.is_admin() then
    raise exception using errcode = '42501', message = 'grade_change_requires_admin';
  end if;
  return new;
end;
$function$;

revoke all on function public.prevent_student_grade_change() from public, anon;
grant execute on function public.prevent_student_grade_change() to authenticated, service_role;

drop trigger if exists prevent_student_grade_change on public.profiles;
create trigger prevent_student_grade_change
before update on public.profiles
for each row execute function public.prevent_student_grade_change();

-- Keep the live result/mistake behavior, but authorize the user before reading
-- answers, writing mistakes, or saving a score.
create or replace function public.submit_lesson_quiz(p_lesson_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path to pg_catalog
as $function$
declare
  v_user uuid := auth.uid();
  v_admin boolean := false;
  v_total integer;
  v_score integer := 0;
  v_q record;
  v_raw text;
  v_choice integer;
begin
  if v_user is null then
    raise exception using errcode = '42501', message = 'auth_required';
  end if;

  v_admin := public.is_admin();

  if not exists (
    select 1
    from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = p_lesson_id
      and l.published = true
      and c.published = true
      and (
        v_admin
        or (
          public.is_approved()
          and exists (
            select 1
            from public.profiles p
            where p.id = v_user
              and (
                (c.requires_code = false and c.grade = p.grade)
                or exists (
                  select 1
                  from public.course_access ca
                  where ca.user_id = v_user
                    and ca.course_id = c.id
                )
              )
          )
        )
      )
  ) then
    raise exception using errcode = '42501', message = 'lesson_not_available';
  end if;

  select count(*) into v_total
    from public.lesson_quiz_questions q
   where q.lesson_id = p_lesson_id;

  if v_total = 0 then
    raise exception using errcode = '22023', message = 'no_questions';
  end if;

  delete from public.mistake_notebook
   where user_id = v_user and lesson_id = p_lesson_id;

  for v_q in
    select q.id, q.question, q.options, a.correct_index
      from public.lesson_quiz_questions q
      join public.lesson_quiz_answers a on a.question_id = q.id
     where q.lesson_id = p_lesson_id
  loop
    v_raw := p_answers ->> (v_q.id::text);
    v_choice := case
      when v_raw is not null and v_raw ~ '^[0-9]+$' then v_raw::integer
      else null
    end;

    if v_choice is not null and v_choice = v_q.correct_index then
      v_score := v_score + 1;
    else
      insert into public.mistake_notebook
        (user_id, lesson_id, question, options, correct_index, chosen_index)
      values
        (v_user, p_lesson_id, v_q.question, v_q.options, v_q.correct_index, v_choice);
    end if;
  end loop;

  insert into public.lesson_quiz_results (user_id, lesson_id, score, total, created_at)
  values (v_user, p_lesson_id, v_score, v_total, now())
  on conflict (user_id, lesson_id)
  do update set
    score = greatest(public.lesson_quiz_results.score, excluded.score),
    total = excluded.total,
    created_at = now();

  return jsonb_build_object('score', v_score, 'total', v_total);
end;
$function$;

revoke all on function public.submit_lesson_quiz(uuid, jsonb) from public, anon;
grant execute on function public.submit_lesson_quiz(uuid, jsonb) to authenticated;
