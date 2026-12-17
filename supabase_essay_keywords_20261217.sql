-- كلمات مفتاحية للأسئلة المقالية + درجة مقترحة أوتوماتيك على إجابة الطالب.
-- إضافي بالكامل: أعمدة جديدة بقيم افتراضية، ومفيش أي تغيير على سلوك
-- الاختيار من متعدد ولا على تصحيح المدرس اليدوي.
-- Rollback: supabase_essay_keywords_20261217_rollback.sql

alter table public.exam_written_questions
  add column if not exists keywords text[] not null default '{}';

alter table public.exam_written_answers
  add column if not exists matched_keywords text[] not null default '{}';

alter table public.exam_written_answers
  add column if not exists auto_mark int;

-- auto = الدرجة اللي اقترحها العدّاد واعتمدها المدرس زي ما هي،
-- manual = المدرس عدّلها بنفسه.
alter table public.exam_written_answers
  add column if not exists mark_source text;

comment on column public.exam_written_questions.keywords is 'الكلمات اللي المفروض تظهر في إجابة الطالب؛ بتتحسب بالكلمة الكاملة ومش حساسة لحالة الحروف.';
comment on column public.exam_written_answers.matched_keywords is 'الكلمات المفتاحية اللي الطالب استخدمها فعلاً وقت التسليم.';
comment on column public.exam_written_answers.auto_mark is 'درجة مقترحة من نسبة الكلمات المستخدمة — مش نهائية لحد ما المدرس يعتمدها.';
