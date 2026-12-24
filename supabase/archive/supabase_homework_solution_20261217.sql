-- نموذج إجابة الواجب وفيديو الحل (2026-12-17)
-- المستر بيحطهم لكل واجب من لوحة التحكم، والطالب مابيشوفهمش غير بعد ما يسلّم.
alter table public.assignments add column if not exists model_answer text;
alter table public.assignments add column if not exists solution_video_url text;
