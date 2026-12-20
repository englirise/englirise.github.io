alter table public.books drop column if exists gallery;
notify pgrst, 'reload schema';
