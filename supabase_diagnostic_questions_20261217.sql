-- بنك أسئلة «اختبار تحديد المستوى» — 10 أسئلة لكل صف على منهج الصف نفسه.
-- الصفحة (diagnostic.html) بتنادي public_unit_quiz بـ p_unit = null، فالدالة
-- بقت تاخد من البنك ده الأول، ولو مفيش أسئلة للصف ترجع لأسئلة الامتحانات القديمة.

create table if not exists public.diagnostic_questions (
  id uuid primary key default gen_random_uuid(),
  grade text not null,
  position integer not null default 0,
  question text not null,
  options jsonb not null,
  correct_index integer not null check (correct_index between 0 and 3),
  unit smallint check (unit between 1 and 6),
  category text check (category in ('grammar','vocab','reading','general')),
  created_at timestamp with time zone not null default now()
);
create index if not exists diagnostic_questions_grade_idx on public.diagnostic_questions(grade, position);

alter table public.diagnostic_questions enable row level security;
drop policy if exists dq_read on public.diagnostic_questions;
create policy dq_read on public.diagnostic_questions for select using (true);
drop policy if exists dq_admin_write on public.diagnostic_questions;
create policy dq_admin_write on public.diagnostic_questions for all using (is_admin()) with check (is_admin());
grant select on public.diagnostic_questions to anon, authenticated;
grant insert, update, delete on public.diagnostic_questions to authenticated;

delete from public.diagnostic_questions where grade in ('grade10','grade11','grade12');

-- أولى ثانوي
insert into public.diagnostic_questions (grade, position, question, options, correct_index, unit, category) values
('grade10', 1, 'My grandfather ___ in a small village near the Nile when he was young.', '["lives","lived","is living","has lived"]', 1, 1, 'grammar'),
('grade10', 2, 'She is the girl ___ helped me carry the bags.', '["who","which","whose","whom"]', 0, 2, 'grammar'),
('grade10', 3, 'We ___ to the museum tomorrow morning; the tickets are booked.', '["go","are going","went","have gone"]', 1, 3, 'grammar'),
('grade10', 4, 'Please do not waste water; we must ___ it for the future.', '["save","spend","throw","borrow"]', 0, 4, 'vocab'),
('grade10', 5, 'You can use this app to ___ your homework before you send it.', '["check","book","break","carry"]', 0, 5, 'vocab'),
('grade10', 6, 'He wants to work in a bank, so he is looking for a job with a good ___.', '["salary","journey","habit","weather"]', 0, 6, 'vocab'),
('grade10', 7, 'The children were playing football ___ it started to rain.', '["when","during","so","because"]', 0, 2, 'grammar'),
('grade10', 8, 'Choose the correct sentence:', '["She doesn''t likes tea.","She doesn''t like tea.","She not like tea.","She don''t like tea."]', 1, 3, 'grammar'),
('grade10', 9, 'A person who always tells the truth is ___.', '["honest","lazy","noisy","careless"]', 0, 3, 'vocab'),
('grade10', 10, 'This is the oldest building ___ the town.', '["in","at","on","by"]', 0, 1, 'grammar');

-- تانية ثانوي
insert into public.diagnostic_questions (grade, position, question, options, correct_index, unit, category) values
('grade11', 1, 'I ___ in this school since 2021.', '["study","have studied","am studying","studied"]', 1, 1, 'grammar'),
('grade11', 2, 'The letter ___ yesterday, so you can collect it now.', '["was sent","sent","has sent","is sending"]', 0, 2, 'grammar'),
('grade11', 3, 'If I had more time, I ___ join the club.', '["will","would","can","am"]', 1, 3, 'grammar'),
('grade11', 4, 'He denied ___ the window.', '["to break","breaking","break","broke"]', 1, 4, 'grammar'),
('grade11', 5, 'A person who starts a new business is called an ___.', '["entrepreneur","engineer","accountant","editor"]', 0, 2, 'vocab'),
('grade11', 6, 'The heavy rain caused a ___ in the valley.', '["flood","crowd","sheet","shelf"]', 0, 4, 'vocab'),
('grade11', 7, 'Some websites spread fake news to ___ people.', '["mislead","repair","translate","measure"]', 0, 5, 'vocab'),
('grade11', 8, 'She asked me ___ I had finished the report.', '["if","that","what","which"]', 0, 1, 'grammar'),
('grade11', 9, 'Using clean energy helps to protect the ___.', '["environment","entertainment","entrance","envelope"]', 0, 3, 'vocab'),
('grade11', 10, 'Choose the correct sentence:', '["He has went to Cairo.","He has gone to Cairo.","He have gone to Cairo.","He has go to Cairo."]', 1, 1, 'grammar');

-- تالتة ثانوي
insert into public.diagnostic_questions (grade, position, question, options, correct_index, unit, category) values
('grade12', 1, 'By the time we arrived, the film ___.', '["had started","has started","starts","was starting"]', 0, 1, 'grammar'),
('grade12', 2, 'If she had studied harder, she ___ the exam.', '["would pass","would have passed","will pass","passes"]', 1, 3, 'grammar'),
('grade12', 3, 'The patient ___ by a specialist tomorrow.', '["will be examined","will examine","examines","is examining"]', 0, 1, 'grammar'),
('grade12', 4, 'Nurses must ___ medication carefully to patients.', '["administer","admire","admit","adopt"]', 0, 1, 'vocab'),
('grade12', 5, 'Machines have ___ the way we work and learn.', '["transformed","transferred","transported","translated"]', 0, 2, 'vocab'),
('grade12', 6, 'We must reduce plastic waste to ___ the environment.', '["protect","protest","provide","produce"]', 0, 3, 'vocab'),
('grade12', 7, 'Coral reefs are home to a huge ___ of marine life.', '["variety","vacancy","validity","vanity"]', 0, 4, 'vocab'),
('grade12', 8, 'He denied ___ the money, but nobody believed him.', '["to take","taking","take","took"]', 1, 5, 'grammar'),
('grade12', 9, 'Winning depends on your ___ as much as on your body.', '["mindset","market","method","margin"]', 0, 5, 'vocab'),
('grade12', 10, 'Choose the correct sentence:', '["She suggested to go early.","She suggested going early.","She suggested go early.","She suggested goes early."]', 1, 6, 'grammar');

-- الدالة: لو مفيش وحدة محددة (تشخيص/كويز عام) تاخد من بنك التشخيص الأول
create or replace function public.public_unit_quiz(p_grade text, p_unit smallint, p_n integer DEFAULT 10)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare out jsonb;
begin
  if p_unit is null then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into out from (
      select d.id, d.question, d.options, d.correct_index, d.unit
      from public.diagnostic_questions d
      where d.grade = p_grade
      order by random() limit greatest(1, least(coalesce(p_n, 10), 20))
    ) x;
  end if;

  if out is null or out = '[]'::jsonb then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into out from (
      select q.id, q.question, q.options, a.correct_index, q.unit
      from public.exam_questions q
      join public.exams e on e.id = q.exam_id
      join public.exam_answers a on a.question_id = q.id
      where e.published and (p_grade is null or e.grade = p_grade)
        and (p_unit is null or q.unit = p_unit)
        and a.correct_index is not null
      order by random() limit greatest(1, least(coalesce(p_n, 10), 20))
    ) x;
  end if;

  if out is null then out := '[]'::jsonb; end if;
  return out;
end $function$;

grant execute on function public.public_unit_quiz(text, smallint, integer) to anon, authenticated;
