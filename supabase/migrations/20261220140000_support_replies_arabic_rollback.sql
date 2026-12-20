alter table public.support_replies drop column if exists label_ar;
alter table public.support_replies drop column if exists body_ar;
notify pgrst, 'reload schema';
