-- v280: معرض صور لكل كتاب (غلاف + صور من جوه الكتاب، لحد 6 صور).
alter table public.books add column if not exists gallery jsonb not null default '[]'::jsonb;
notify pgrst, 'reload schema';
