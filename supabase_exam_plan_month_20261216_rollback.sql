alter table public.exams drop constraint if exists exams_plan_month_check;
alter table public.exams drop column if exists plan_month;
