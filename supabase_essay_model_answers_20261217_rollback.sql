alter table public.exam_written_questions
  drop column if exists model_answer_1,
  drop column if exists model_answer_2;
