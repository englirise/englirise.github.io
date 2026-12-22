-- نموذج إجابة الامتحان الكتابي: كان أي طالب مسجل يقدر يقرأ model_answer_1/2
-- قبل التسليم، لأن سياسة ewq_read كانت USING (true) وبتتغلب على بوابة الاشتراك.
-- القرار (كريم، 22 ديسمبر): النموذج يظهر بعد التسليم بس.
--
-- RLS بتمنع صفوف مش أعمدة، فالحل هنا:
--   1) نشيل القراءة المفتوحة ونحط قراءة للطالب (بوابة الاشتراك الموجودة) + قراءة للمدرس/المساعد.
--   2) نمنع قراءة أعمدة النموذج من الجدول مباشرة (صلاحية على مستوى العمود).
--   3) النموذج بيتقرأ من دالة واحدة بترجّع الأعمدة دي للمصرح لهم بس.
-- الجدول فاضي حاليًا (0 صفوف) فمفيش امتحان قايم بيتأثر.

drop policy if exists "ewq_read" on public.exam_written_questions;

-- بوابة الاشتراك (سياسة RESTRICTIVE) بتتطبق مع أي سياسة permissive، فلازم تفضل
-- فيه سياسة permissive للطالب المسجل، وإلا الجدول يبقى مقفول تمامًا.
drop policy if exists "ewq_student_read" on public.exam_written_questions;
create policy "ewq_student_read" on public.exam_written_questions
  for select to authenticated
  using (auth.uid() is not null);

drop policy if exists "ewq_staff_read" on public.exam_written_questions;
create policy "ewq_staff_read" on public.exam_written_questions
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.exams e
      where e.id = exam_written_questions.exam_id
        and public.can_area('exams', e.grade)
    )
  );

revoke select on public.exam_written_questions from authenticated;
grant select (id, exam_id, position, question, max_mark, created_at, keywords)
  on public.exam_written_questions to authenticated;

create or replace function public.written_model_answers(p_exam_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', q.id,
           'model_answer_1', q.model_answer_1,
           'model_answer_2', q.model_answer_2
         ) order by q.position, q.id), '[]'::jsonb)
  from public.exam_written_questions q
  where q.exam_id = p_exam_id
    and (
      public.is_admin()
      or exists (
        select 1 from public.exams e
        where e.id = p_exam_id and public.can_area('exams', e.grade)
      )
      or exists (
        select 1 from public.exam_written_answers a
        where a.exam_id = p_exam_id
          and a.user_id = auth.uid()
          and a.submitted_at is not null
      )
    );
$$;

revoke all on function public.written_model_answers(uuid) from public;
revoke all on function public.written_model_answers(uuid) from anon;
grant execute on function public.written_model_answers(uuid) to authenticated;
