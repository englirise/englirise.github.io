-- نموذجين إجابة للأسئلة المقالية، عشان الطالب يفتحهم من صفحة نتيجة الامتحان.
alter table public.exam_written_questions
  add column if not exists model_answer_1 text,
  add column if not exists model_answer_2 text;

comment on column public.exam_written_questions.model_answer_1 is
  'نموذج الإجابة الأول للسؤال المقالي (بيظهر للطالب في صفحة النتيجة)';
comment on column public.exam_written_questions.model_answer_2 is
  'نموذج الإجابة الثاني للسؤال المقالي (بيظهر للطالب في صفحة النتيجة)';

-- السياسة الموجودة ewq_read (SELECT لكل المستخدمين) بتغطي القراءة للطالب،
-- و ewq_admin_write بتغطي كتابة المدرس. مفيش سياسة جديدة محتاجة.
