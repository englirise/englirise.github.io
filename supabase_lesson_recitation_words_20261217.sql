-- كلمات التسميع لكل درس، المدرس هو اللي يختارها بنفسه.
-- لو الدرس مفيهوش كلمات مختارة، الطالب مش بيشوف خطوة التسميع خالص.
create table if not exists public.lesson_recitation_words (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  word text not null,
  meaning text,
  position integer not null default 0,
  created_at timestamp with time zone not null default now(),
  constraint lrw_word_len check (char_length(btrim(word)) between 1 and 120),
  constraint lrw_meaning_len check (meaning is null or char_length(btrim(meaning)) between 1 and 300)
);

create index if not exists lesson_recitation_words_lesson_idx
  on public.lesson_recitation_words (lesson_id, position);

alter table public.lesson_recitation_words enable row level security;

drop policy if exists lrw_read on public.lesson_recitation_words;
create policy lrw_read on public.lesson_recitation_words
  for select to authenticated using (true);

drop policy if exists lrw_admin_write on public.lesson_recitation_words;
create policy lrw_admin_write on public.lesson_recitation_words
  for all to authenticated using (is_admin()) with check (is_admin());

-- الصلاحيات: RLS لوحدها مش كفاية — لازم grants للـ authenticated
grant select, insert, update, delete on public.lesson_recitation_words to authenticated;
grant select, insert, update, delete on public.lesson_recitation_words to service_role;
