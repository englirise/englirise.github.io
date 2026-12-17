alter table public.exam_written_answers drop column if exists mark_source;
alter table public.exam_written_answers drop column if exists auto_mark;
alter table public.exam_written_answers drop column if exists matched_keywords;
alter table public.exam_written_questions drop column if exists keywords;
