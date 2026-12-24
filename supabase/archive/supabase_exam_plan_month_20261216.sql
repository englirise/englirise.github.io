-- عمود الشهر على الامتحانات: كارت «امتحانات الشهر» كان بيطلبه من زمان
-- والعمود مش موجود، فكل فتحة صفحة كانت بتدفع طلب بيرجع 400.
alter table public.exams add column if not exists plan_month smallint;
alter table public.exams drop constraint if exists exams_plan_month_check;
alter table public.exams add constraint exams_plan_month_check
  check (plan_month is null or plan_month between 1 and 3);
