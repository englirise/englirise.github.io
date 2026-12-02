-- Englirise exam-management enhancements (additive, keeps existing exams/results intact).
-- Adds scheduled access windows, an admin-only reusable question bank, and atomic admin RPCs.

create table if not exists public.exam_question_bank (
  id uuid primary key default gen_random_uuid(),
  grade text not null check (grade in ('grade10','grade11','grade12')),
  unit smallint check (unit between 1 and 6),
  difficulty text check (difficulty in ('easy','medium','hard')),
  question text not null check (char_length(btrim(question)) between 1 and 1200),
  options jsonb not null check (jsonb_typeof(options) = 'array'),
  correct_index integer not null check (correct_index >= 0 and correct_index < jsonb_array_length(options)),
  explanation text check (explanation is null or char_length(btrim(explanation)) between 1 and 1000),
  created_at timestamptz not null default now()
);

alter table public.exams
  add column if not exists opens_at timestamptz,
  add column if not exists closes_at timestamptz;

do $migration$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.exams'::regclass and conname = 'exams_valid_time_window'
  ) then
    alter table public.exams add constraint exams_valid_time_window
      check (opens_at is null or closes_at is null or closes_at > opens_at);
  end if;
end;
$migration$;

alter table public.exam_questions
  add column if not exists unit smallint check (unit between 1 and 6),
  add column if not exists difficulty text check (difficulty in ('easy','medium','hard')),
  add column if not exists bank_question_id uuid references public.exam_question_bank(id) on delete set null;

create index if not exists exam_question_bank_grade_unit_difficulty_idx
  on public.exam_question_bank (grade, unit, difficulty, created_at desc);
create index if not exists exams_published_window_idx
  on public.exams (grade, opens_at, closes_at) where published = true;

alter table public.exam_question_bank enable row level security;
revoke all on table public.exam_question_bank from public, anon;
grant select, insert, update, delete on table public.exam_question_bank to authenticated;
drop policy if exists "Admins manage exam question bank" on public.exam_question_bank;
create policy "Admins manage exam question bank"
  on public.exam_question_bank for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Students can read only exams that are published and inside their class's time window.
drop policy if exists "Students read own grade exams" on public.exams;
drop policy if exists "Students read published exams" on public.exams;
drop policy if exists "Students read available grade exams" on public.exams;
create policy "Students read available grade exams"
  on public.exams for select to authenticated
  using (
    published = true
    and grade = (select p.grade::text from public.profiles p where p.id = auth.uid())
    and (opens_at is null or opens_at <= now())
    and (closes_at is null or closes_at > now())
  );

drop policy if exists "Students read own grade questions" on public.exam_questions;
drop policy if exists "Students read questions for published exams" on public.exam_questions;
drop policy if exists "Students read available exam questions" on public.exam_questions;
create policy "Students read available exam questions"
  on public.exam_questions for select to authenticated
  using (
    exists (
      select 1 from public.exams e
      where e.id = exam_id
        and e.published = true
        and e.grade = (select p.grade::text from public.profiles p where p.id = auth.uid())
        and (e.opens_at is null or e.opens_at <= now())
        and (e.closes_at is null or e.closes_at > now())
    )
  );

-- Defense in depth: submit_exam is SECURITY DEFINER, so reject a result insert outside the window.
create or replace function public.enforce_exam_window_before_result()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_grade text;
  v_published boolean;
  v_opens_at timestamptz;
  v_closes_at timestamptz;
  v_student_grade text;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  select e.grade, e.published, e.opens_at, e.closes_at
    into v_grade, v_published, v_opens_at, v_closes_at
    from public.exams e where e.id = new.exam_id;
  if not found or not v_published
     or (v_opens_at is not null and now() < v_opens_at)
     or (v_closes_at is not null and now() >= v_closes_at) then
    raise exception using errcode = 'P0001', message = 'exam_not_available';
  end if;

  select p.grade::text into v_student_grade
    from public.profiles p where p.id = auth.uid();
  if v_student_grade is distinct from v_grade then
    raise exception using errcode = '42501', message = 'exam_grade_mismatch';
  end if;
  return new;
end;
$function$;
revoke all on function public.enforce_exam_window_before_result() from public, anon, authenticated;
drop trigger if exists enforce_exam_window_before_result on public.exam_results;
create trigger enforce_exam_window_before_result
  before insert on public.exam_results
  for each row execute function public.enforce_exam_window_before_result();

-- Save one manually-authored question, answer key, optional explanation, and optional bank copy atomically.
create or replace function public.admin_save_exam_question_v2(
  p_exam_id uuid,
  p_position integer,
  p_question text,
  p_options jsonb,
  p_correct_index integer,
  p_unit integer default null,
  p_difficulty text default null,
  p_explanation text default null,
  p_save_to_bank boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_grade text;
  v_published boolean;
  v_question_id uuid;
  v_bank_id uuid;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'admin_only';
  end if;
  if p_exam_id is null or p_position is null or p_position < 0 then
    raise exception using errcode = '22023', message = 'exam_and_nonnegative_position_required';
  end if;
  if p_question is null or char_length(btrim(p_question)) not between 1 and 1200 then
    raise exception using errcode = '22023', message = 'question_must_be_1_to_1200_characters';
  end if;
  if p_options is null or jsonb_typeof(p_options) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'options_must_be_an_array';
  end if;
  if jsonb_array_length(p_options) not between 2 and 8 then
    raise exception using errcode = '22023', message = 'options_must_contain_2_to_8_items';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_options) as item(value)
    where jsonb_typeof(value) is distinct from 'string'
       or char_length(btrim(value #>> '{}')) not between 1 and 300
  ) then
    raise exception using errcode = '22023', message = 'each_option_must_be_1_to_300_characters';
  end if;
  if p_correct_index is null or p_correct_index < 0 or p_correct_index >= jsonb_array_length(p_options) then
    raise exception using errcode = '22023', message = 'correct_index_out_of_range';
  end if;
  if p_unit is not null and p_unit not between 1 and 6 then
    raise exception using errcode = '22023', message = 'unit_must_be_1_to_6';
  end if;
  if p_difficulty is not null and p_difficulty not in ('easy','medium','hard') then
    raise exception using errcode = '22023', message = 'invalid_difficulty';
  end if;
  if p_explanation is not null and char_length(btrim(p_explanation)) > 1000 then
    raise exception using errcode = '22023', message = 'explanation_too_long';
  end if;

  select e.grade, e.published into v_grade, v_published
    from public.exams e where e.id = p_exam_id for update;
  if not found then raise exception using errcode = '23503', message = 'exam_not_found'; end if;
  if v_published then raise exception using errcode = '55000', message = 'exam_must_be_unpublished_before_editing'; end if;

  insert into public.exam_questions (exam_id, position, question, options, unit, difficulty)
  values (p_exam_id, p_position, btrim(p_question), p_options, p_unit, p_difficulty)
  returning id into v_question_id;
  insert into public.exam_answers (question_id, correct_index) values (v_question_id, p_correct_index);
  if nullif(btrim(coalesce(p_explanation, '')), '') is not null then
    insert into public.exam_question_explanations (question_id, explanation)
    values (v_question_id, btrim(p_explanation));
  end if;
  if coalesce(p_save_to_bank, false) then
    insert into public.exam_question_bank (grade, unit, difficulty, question, options, correct_index, explanation)
    values (v_grade, p_unit, p_difficulty, btrim(p_question), p_options, p_correct_index, nullif(btrim(coalesce(p_explanation, '')), ''))
    returning id into v_bank_id;
    update public.exam_questions set bank_question_id = v_bank_id where id = v_question_id;
  end if;
  return v_question_id;
end;
$function$;
revoke all on function public.admin_save_exam_question_v2(uuid, integer, text, jsonb, integer, integer, text, text, boolean) from public, anon;
grant execute on function public.admin_save_exam_question_v2(uuid, integer, text, jsonb, integer, integer, text, text, boolean) to authenticated;

-- Import one complete CSV preview in a single transaction; any invalid row aborts all inserts.
create or replace function public.admin_import_exam_questions(
  p_exam_id uuid,
  p_questions jsonb,
  p_save_to_bank boolean default false
)
returns integer
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_grade text;
  v_published boolean;
  v_item jsonb;
  v_options jsonb;
  v_question text;
  v_explanation text;
  v_unit_text text;
  v_unit integer;
  v_difficulty text;
  v_correct_index integer;
  v_position integer;
  v_question_id uuid;
  v_bank_id uuid;
  v_inserted integer := 0;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'admin_only';
  end if;
  if p_exam_id is null then raise exception using errcode = '22023', message = 'exam_id_required'; end if;
  if p_questions is null or jsonb_typeof(p_questions) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'import_must_be_an_array';
  end if;
  if jsonb_array_length(p_questions) < 1 or jsonb_array_length(p_questions) > 100 then
    raise exception using errcode = '22023', message = 'import_must_contain_1_to_100_questions';
  end if;
  select e.grade, e.published into v_grade, v_published
    from public.exams e where e.id = p_exam_id for update;
  if not found then raise exception using errcode = '23503', message = 'exam_not_found'; end if;
  if v_published then raise exception using errcode = '55000', message = 'exam_must_be_unpublished_before_editing'; end if;
  select coalesce(max(q.position), -1) + 1 into v_position from public.exam_questions q where q.exam_id = p_exam_id;

  for v_item in select value from jsonb_array_elements(p_questions) as x(value) loop
    if jsonb_typeof(v_item) is distinct from 'object' then
      raise exception using errcode = '22023', message = 'each_import_row_must_be_an_object';
    end if;
    v_question := btrim(coalesce(v_item->>'question', ''));
    v_options := v_item->'options';
    v_explanation := nullif(btrim(coalesce(v_item->>'explanation', '')), '');
    if char_length(v_question) not between 1 and 1200 then
      raise exception using errcode = '22023', message = 'question_must_be_1_to_1200_characters';
    end if;
    if jsonb_typeof(v_options) is distinct from 'array' then
      raise exception using errcode = '22023', message = 'options_must_be_an_array';
    end if;
    if jsonb_array_length(v_options) not between 2 and 8 then
      raise exception using errcode = '22023', message = 'options_must_contain_2_to_8_items';
    end if;
    if exists (
      select 1 from jsonb_array_elements(v_options) as opt(value)
      where jsonb_typeof(value) is distinct from 'string'
         or char_length(btrim(value #>> '{}')) not between 1 and 300
    ) then
      raise exception using errcode = '22023', message = 'each_option_must_be_1_to_300_characters';
    end if;
    if coalesce(v_item->>'correct_index', '') !~ '^[0-7]$' then
      raise exception using errcode = '22023', message = 'correct_index_must_be_zero_based_integer';
    end if;
    v_correct_index := (v_item->>'correct_index')::integer;
    if v_correct_index >= jsonb_array_length(v_options) then
      raise exception using errcode = '22023', message = 'correct_index_out_of_range';
    end if;
    v_unit_text := nullif(btrim(coalesce(v_item->>'unit', '')), '');
    if v_unit_text is null or v_unit_text = 'null' then v_unit := null;
    else
      if v_unit_text !~ '^[1-6]$' then raise exception using errcode = '22023', message = 'unit_must_be_1_to_6'; end if;
      v_unit := v_unit_text::integer;
    end if;
    v_difficulty := nullif(lower(btrim(coalesce(v_item->>'difficulty', ''))), '');
    if v_difficulty is not null and v_difficulty not in ('easy','medium','hard') then
      raise exception using errcode = '22023', message = 'invalid_difficulty';
    end if;
    if v_explanation is not null and char_length(v_explanation) > 1000 then
      raise exception using errcode = '22023', message = 'explanation_too_long';
    end if;

    insert into public.exam_questions (exam_id, position, question, options, unit, difficulty)
    values (p_exam_id, v_position, v_question, v_options, v_unit, v_difficulty)
    returning id into v_question_id;
    insert into public.exam_answers (question_id, correct_index) values (v_question_id, v_correct_index);
    if v_explanation is not null then
      insert into public.exam_question_explanations (question_id, explanation) values (v_question_id, v_explanation);
    end if;
    if coalesce(p_save_to_bank, false) then
      insert into public.exam_question_bank (grade, unit, difficulty, question, options, correct_index, explanation)
      values (v_grade, v_unit, v_difficulty, v_question, v_options, v_correct_index, v_explanation)
      returning id into v_bank_id;
      update public.exam_questions set bank_question_id = v_bank_id where id = v_question_id;
    end if;
    v_position := v_position + 1;
    v_inserted := v_inserted + 1;
  end loop;
  return v_inserted;
end;
$function$;
revoke all on function public.admin_import_exam_questions(uuid, jsonb, boolean) from public, anon;
grant execute on function public.admin_import_exam_questions(uuid, jsonb, boolean) to authenticated;

-- Copy one bank question into an unpublished exam, preserving the answer key and explanation.
create or replace function public.admin_add_bank_question_to_exam(
  p_exam_id uuid,
  p_bank_question_id uuid,
  p_position integer
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_exam_grade text;
  v_exam_published boolean;
  v_bank public.exam_question_bank%rowtype;
  v_question_id uuid;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'admin_only';
  end if;
  if p_exam_id is null or p_bank_question_id is null or p_position is null or p_position < 0 then
    raise exception using errcode = '22023', message = 'exam_bank_question_and_position_required';
  end if;
  select e.grade, e.published into v_exam_grade, v_exam_published
    from public.exams e where e.id = p_exam_id for update;
  if not found then raise exception using errcode = '23503', message = 'exam_not_found'; end if;
  if v_exam_published then raise exception using errcode = '55000', message = 'exam_must_be_unpublished_before_editing'; end if;
  select * into v_bank from public.exam_question_bank b where b.id = p_bank_question_id;
  if not found then raise exception using errcode = '23503', message = 'bank_question_not_found'; end if;
  if v_bank.grade <> v_exam_grade then raise exception using errcode = '22023', message = 'bank_question_grade_mismatch'; end if;
  if exists (select 1 from public.exam_questions q where q.exam_id = p_exam_id and q.bank_question_id = p_bank_question_id) then
    raise exception using errcode = '23505', message = 'bank_question_already_added';
  end if;
  insert into public.exam_questions (exam_id, position, question, options, unit, difficulty, bank_question_id)
  values (p_exam_id, p_position, v_bank.question, v_bank.options, v_bank.unit, v_bank.difficulty, v_bank.id)
  returning id into v_question_id;
  insert into public.exam_answers (question_id, correct_index) values (v_question_id, v_bank.correct_index);
  if v_bank.explanation is not null then
    insert into public.exam_question_explanations (question_id, explanation) values (v_question_id, v_bank.explanation);
  end if;
  return v_question_id;
end;
$function$;
revoke all on function public.admin_add_bank_question_to_exam(uuid, uuid, integer) from public, anon;
grant execute on function public.admin_add_bank_question_to_exam(uuid, uuid, integer) to authenticated;

-- Save any existing exam question to the reusable bank; repeat calls are safe.
create or replace function public.admin_save_exam_question_to_bank(p_question_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_question public.exam_questions%rowtype;
  v_grade text;
  v_correct_index integer;
  v_explanation text;
  v_bank_id uuid;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'admin_only';
  end if;
  select q.* into v_question from public.exam_questions q where q.id = p_question_id for update;
  if not found then raise exception using errcode = '23503', message = 'question_not_found'; end if;
  if v_question.bank_question_id is not null then return v_question.bank_question_id; end if;
  select e.grade into v_grade from public.exams e where e.id = v_question.exam_id;
  select a.correct_index into v_correct_index from public.exam_answers a where a.question_id = p_question_id;
  if v_correct_index is null then raise exception using errcode = '55000', message = 'question_answer_key_required'; end if;
  select x.explanation into v_explanation from public.exam_question_explanations x where x.question_id = p_question_id;
  insert into public.exam_question_bank (grade, unit, difficulty, question, options, correct_index, explanation)
  values (v_grade, v_question.unit, v_question.difficulty, v_question.question, v_question.options, v_correct_index, v_explanation)
  returning id into v_bank_id;
  update public.exam_questions set bank_question_id = v_bank_id where id = p_question_id;
  return v_bank_id;
end;
$function$;
revoke all on function public.admin_save_exam_question_to_bank(uuid) from public, anon;
grant execute on function public.admin_save_exam_question_to_bank(uuid) to authenticated;

-- Duplicate an exam and all question data as a fresh unpublished draft; scheduling is intentionally cleared.
create or replace function public.admin_duplicate_exam(p_exam_id uuid, p_new_title text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_source public.exams%rowtype;
  v_new_exam_id uuid;
  v_question record;
  v_new_question_id uuid;
  v_position integer;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'admin_only';
  end if;
  if p_exam_id is null or p_new_title is null or char_length(btrim(p_new_title)) not between 1 and 160 then
    raise exception using errcode = '22023', message = 'new_title_must_be_1_to_160_characters';
  end if;
  select * into v_source from public.exams e where e.id = p_exam_id;
  if not found then raise exception using errcode = '23503', message = 'exam_not_found'; end if;
  insert into public.exams (grade, title, description, published, position, opens_at, closes_at)
  values (v_source.grade, btrim(p_new_title), v_source.description, false,
          coalesce((select max(e.position) + 1 from public.exams e where e.grade = v_source.grade), 0), null, null)
  returning id into v_new_exam_id;

  for v_question in
    select q.position, q.question, q.options, q.unit, q.difficulty, q.bank_question_id,
           a.correct_index, x.explanation
      from public.exam_questions q
      left join public.exam_answers a on a.question_id = q.id
      left join public.exam_question_explanations x on x.question_id = q.id
     where q.exam_id = p_exam_id
     order by q.position, q.id
  loop
    insert into public.exam_questions (exam_id, position, question, options, unit, difficulty, bank_question_id)
    values (v_new_exam_id, v_question.position, v_question.question, v_question.options,
            v_question.unit, v_question.difficulty, v_question.bank_question_id)
    returning id into v_new_question_id;
    if v_question.correct_index is not null then
      insert into public.exam_answers (question_id, correct_index) values (v_new_question_id, v_question.correct_index);
    end if;
    if v_question.explanation is not null then
      insert into public.exam_question_explanations (question_id, explanation)
      values (v_new_question_id, v_question.explanation);
    end if;
  end loop;
  return v_new_exam_id;
end;
$function$;
revoke all on function public.admin_duplicate_exam(uuid, text) from public, anon;
grant execute on function public.admin_duplicate_exam(uuid, text) to authenticated;
