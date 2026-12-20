-- الجولة التعريفية للطالب الجديد: تظهر مرة واحدة لكل حساب (محفوظة في البروفايل،
-- مش في المتصفح بس) عشان لو دخل من جهاز تاني ما تتكررش.
alter table public.profiles add column if not exists tour_done boolean not null default false;
