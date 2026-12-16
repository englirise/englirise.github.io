-- Cover the written-question branch of official exams as well.
-- Own written answers remain readable after expiry; existing attempts can finish.
drop policy if exists "Monthly subscription gate written exam questions" on public.exam_written_questions;
create policy "Monthly subscription gate written exam questions"
  on public.exam_written_questions as restrictive
  for select to authenticated
  using (
    public.exam_month_access_allowed(exam_id)
    or exists (
      select 1 from public.exam_attempts a
      where a.exam_id = exam_written_questions.exam_id
        and a.user_id = auth.uid()
    )
  );

drop policy if exists "Monthly subscription gate written answer inserts" on public.exam_written_answers;
create policy "Monthly subscription gate written answer inserts"
  on public.exam_written_answers as restrictive
  for insert to authenticated
  with check (
    public.exam_month_access_allowed(exam_id)
    or exists (
      select 1 from public.exam_attempts a
      where a.exam_id = exam_written_answers.exam_id
        and a.user_id = auth.uid()
    )
  );

drop policy if exists "Monthly subscription gate written answer updates" on public.exam_written_answers;
create policy "Monthly subscription gate written answer updates"
  on public.exam_written_answers as restrictive
  for update to authenticated
  using (
    public.exam_month_access_allowed(exam_id)
    or exists (
      select 1 from public.exam_attempts a
      where a.exam_id = exam_written_answers.exam_id
        and a.user_id = auth.uid()
    )
  )
  with check (
    public.exam_month_access_allowed(exam_id)
    or exists (
      select 1 from public.exam_attempts a
      where a.exam_id = exam_written_answers.exam_id
        and a.user_id = auth.uid()
    )
  );
