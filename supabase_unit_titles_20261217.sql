-- أسماء الوحدات بقت في الداتابيز بدل ما تكون مكتوبة في الكود، عشان مستر كريم
-- يغيّرها بنفسه من لوحة التحكم. الصفحات بتقرا الجدول ولو مفيش صف بترجع للأسماء
-- المكتوبة في الكود.
create table if not exists public.unit_titles (
  grade text not null,
  unit smallint not null check (unit between 1 and 6),
  title text not null,
  updated_at timestamp with time zone not null default now(),
  primary key (grade, unit)
);

alter table public.unit_titles enable row level security;
drop policy if exists ut_read on public.unit_titles;
create policy ut_read on public.unit_titles for select using (true);
drop policy if exists ut_admin_write on public.unit_titles;
create policy ut_admin_write on public.unit_titles for all using (is_admin()) with check (is_admin());
grant select on public.unit_titles to anon, authenticated;
grant insert, update, delete on public.unit_titles to authenticated;

insert into public.unit_titles (grade, unit, title) values
('grade10',1,'Egypt''s Heritage'),('grade10',2,'Hands Help, Hearts Care'),('grade10',3,'Truth Vs. Lies'),
('grade10',4,'Save and Shine'),('grade10',5,'Using Technology at School'),('grade10',6,'Job Hunting'),
('grade11',1,'Egypt - Africa Cooperation'),('grade11',2,'Startups & Young Entrepreneurs'),
('grade11',3,'Sustainable Development Goals (SDGs)'),('grade11',4,'Natural Disasters'),
('grade11',5,'Media Manipulation'),('grade11',6,'Soft Skills Vs. Hard Skills'),
('grade12',1,'Inside the World of Care'),('grade12',2,'The Power of Machines'),
('grade12',3,'Protect Nature, Protect Future'),('grade12',4,'Marine Life'),
('grade12',5,'From Muscles to Mindset'),('grade12',6,'Let''s Hang Out')
on conflict (grade, unit) do nothing;
