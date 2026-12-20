-- إصلاحات التدقيق:
-- 1) lesson_video: التحقق من الاشتراك جوه الدالة نفسها (مش معتمد على monthly_access_enabled).
--    المجاني بيفضل مفتوح، والمشترك بيفضل بيمر بشرط ترتيب الدروس، وغير المشترك بياخد null.
-- 2) vocab_words: شرط الاشتراك في سياسة القراءة.
-- 3) مسح سياسات bucket «library» القديمة (الباكت نفسه اتمسح).

create or replace function public.lesson_video(p_lesson uuid)
returns text
language sql
stable
security definer
set search_path to 'public'
as $$
  select case
           when public.is_admin() then l.youtube_url
           when coalesce(l.is_free, false) then l.youtube_url
           when public.has_unit_subscription(l.course_id, coalesce(l.unit, 1))
                or exists (select 1 from public.lesson_unlocks u where u.lesson_id = l.id and u.user_id = auth.uid())
             then case when public.my_lesson_state(p_lesson) = 'open' then l.youtube_url else null end
           else null
         end
  from public.lessons l
  where l.id = p_lesson
    and l.published
$$;

drop policy if exists "Students read own grade vocab" on public.vocab_words;
create policy "Students read own grade vocab" on public.vocab_words
  for select to authenticated
  using (
    public.is_admin()
    or (
      grade = (select p.grade from public.profiles p where p.id = auth.uid())
      and exists (
        select 1
        from public.lessons l
        join public.courses c on c.id = l.course_id
        where c.grade = vocab_words.grade
          and c.published
          and l.published
          and coalesce(l.unit, 1) = coalesce(vocab_words.unit, 1)
          and public.has_unit_subscription(l.course_id, coalesce(l.unit, 1))
      )
    )
  );

drop policy if exists "library storage public read" on storage.objects;
drop policy if exists "library storage admin write" on storage.objects;
drop policy if exists "library storage admin update" on storage.objects;
drop policy if exists "library storage admin delete" on storage.objects;
