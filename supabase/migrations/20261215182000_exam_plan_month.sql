-- Exams: an optional month (1..3) so a grade-level exam can live inside that
-- month's card instead of the loose «امتحانات الصف» block.
-- Nullable on purpose: when it is null the page works it out from the exam's
-- unit, and from the lesson title when the exam has no unit.
-- Nothing about questions, answers, attempts or results changes.

alter table public.exams
  add column if not exists plan_month smallint;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'exams_plan_month_check'
  ) then
    alter table public.exams
      add constraint exams_plan_month_check check (plan_month is null or plan_month between 1 and 3);
  end if;
end;
$$;
