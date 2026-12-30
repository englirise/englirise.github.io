-- 2026-12-31 — الحصة اللايف بتوصل لدرس
-- كريم (٣١ ديسمبر ٢٠٢٦): «تسجيل الحصة يتحول لدرس بضغطة» و«ربط الحصة بالدرس بتاعها».
-- إضافي بالكامل: عمودين جداد على live_sessions، مفيش أي تغيير في عمود موجود.

alter table public.live_sessions add column if not exists recording_url text;
alter table public.live_sessions add column if not exists lesson_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'live_sessions_lesson_id_fkey'
  ) then
    alter table public.live_sessions
      add constraint live_sessions_lesson_id_fkey
      foreign key (lesson_id) references public.lessons(id) on delete set null;
  end if;
end $$;

create index if not exists live_sessions_lesson_id_idx on public.live_sessions (lesson_id);

comment on column public.live_sessions.recording_url is 'رابط تسجيل الحصة (يوتيوب/درايف) — بيتحول لدرس بضغطة من لوحة المستر';
comment on column public.live_sessions.lesson_id is 'الدرس اللي اتعمل من الحصة';

-- الصلاحيات: الجدول عنده grants على مستوى الأعمدة، فالعمودين الجداد لازم
-- يتصرح لهم صريح، وإلا القراءة ترفض بـpermission denied for table live_sessions.
grant select (recording_url, lesson_id), update (recording_url, lesson_id)
  on public.live_sessions to authenticated;
