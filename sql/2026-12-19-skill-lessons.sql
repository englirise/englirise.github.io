-- مهارات اللغة: قايمة المقاطع بقت في الداتابيز بدل ما تكون مكتوبة في course.html
-- (التاريخ: 2026-12-19). المحتوى الأصلي (النصوص والتمارين) لسه في الكود لأنه مربوط
-- بملفات الصوت، واللي بيتعدل من اللوحة هو القايمة: المستوى والاسم والمدة والترتيب والنشر.

create table if not exists public.skill_lessons (
  id uuid primary key default gen_random_uuid(),
  level text not null,
  position integer not null default 0,
  title text not null,
  duration text not null default '',
  slug text not null unique,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.skill_lessons enable row level security;

drop policy if exists "Anyone reads published skill lessons" on public.skill_lessons;
create policy "Anyone reads published skill lessons" on public.skill_lessons
  for select using (published or is_admin());

drop policy if exists "Admins manage skill lessons" on public.skill_lessons;
create policy "Admins manage skill lessons" on public.skill_lessons
  for all to authenticated using (is_admin()) with check (is_admin());

grant select on public.skill_lessons to anon, authenticated;
grant insert, update, delete on public.skill_lessons to authenticated;

insert into public.skill_lessons (level, position, title, duration, slug, published) values
('A1',1,'A request from your boss','1:39','a1-01-request-from-your-boss',true),
('A1',2,'A voicemail message','1:30','a1-02-a-voicemail-message',true),
('A1',3,'Booking a table','2:07','a1-03-booking-a-table',true),
('A1',4,'Business cards','1:41','a1-04-business-cards',true),
('A1',5,'Finding the library','2:09','a1-05-finding-the-library',true),
('A1',6,'Meeting a new team member','1:32','a1-06-meeting-a-new-team-member',true),
('A1',7,'Meeting other students','1:41','a1-07-meeting-other-students',true),
('A1',8,'Meeting people at a dinner','1:19','a1-08-meeting-people-at-a-dinner',true),
('A1',9,'Ordering in a café','2:02','a1-09-ordering-in-a-cafe',true),
('A1',10,'Organising a group project','1:49','a1-10-organising-a-group-project',true),
('A1',11,'Shopping for clothes','1:13','a1-11-shopping-for-clothes',true),
('A1',12,'The first English class','2:44','a1-12-the-first-english-class',true),
('A2',13,'A morning briefing','2:23','a2-01-a-morning-briefing',true),
('A2',14,'An invitation to a party','2:26','a2-02-an-invitation-to-a-party',true),
('A2',15,'Changing a meeting time','1:47','a2-03-changing-a-meeting-time',true),
('A2',16,'Changing plans','2:02','a2-04-changing-plans',true),
('A2',17,'Facts and figures','2:10','a2-05-facts-and-figures',true),
('A2',18,'Four conversations','4:12','a2-06-four-conversations',true),
('A2',19,'Instructions for an assignment','2:50','a2-07-instructions-for-an-assignment',true),
('A2',20,'Leaving a message','2:38','a2-08-leaving-a-message',true),
('A2',21,'Missing a class','1:52','a2-09-missing-a-class',true),
('A2',22,'Transport announcements','2:28','a2-10-transport-announcements',true),
('A2',23,'Understanding an explanation','2:37','a2-11-understanding-an-explanation',true),
('A2',24,'Who''s who in the office','1:54','a2-12-whos-who-in-the-office',true),
('B1',25,'A phone call from a customer','2:26','b1-01-a-phone-call-from-a-customer',true),
('B1',26,'A student discussion','3:04','b1-02-student-discussion',true),
('B1',27,'A team meeting about diversity','2:56','b1-03-a-team-meeting-about-diversity',true),
('B1',28,'A weather forecast','2:08','b1-04-a-weather-forecast',true),
('B1',29,'An interview about listening skills','3:11','b1-05-an-interview-about-listening-skills',true),
('B1',30,'An introduction to a lecture','3:31','b1-06-an-introduction-to-a-lecture',true),
('B1',31,'Arriving late to class','2:24','b1-07-arriving-late-to-class',true),
('B1',32,'At the chemist','1:38','b1-08-at-the-chemist',true),
('B1',33,'Chatting about a series','3:01','b1-09-chatting-about-a-series',true),
('B1',34,'Making a decision','3:29','b1-10-making-a-decision',true),
('B1',35,'Meeting an old friend','2:25','b1-11-meeting-an-old-friend',true),
('B1',36,'Work-life balance','2:59','b1-12-work-life-balance',true)
on conflict (slug) do nothing;

-- تصحيح: anon مش مسموح له ينفّذ is_admin()، فبنفصل سياسة القراءة العامة
-- عن سياسة الأدمن بدل ما نحط الاتنين في شرط واحد.
drop policy if exists "Anyone reads published skill lessons" on public.skill_lessons;
drop policy if exists "Anon reads published skill lessons" on public.skill_lessons;
create policy "Anon reads published skill lessons" on public.skill_lessons
  for select to anon using (published);
drop policy if exists "Auth reads skill lessons" on public.skill_lessons;
create policy "Auth reads skill lessons" on public.skill_lessons
  for select to authenticated using (published or is_admin());
