-- Englirise: free demo lessons (item 19)
-- 1) per-lesson "free" flag + one-line description
-- 2) one narrow function for the public page: published free lessons only,
--    returning nothing but title, description and video_url. No table grant to anon.
-- 3) first sample lesson (Present Simple, grade 3 secondary, unit 1) with NEW sample quiz
--    questions. These are not the questions of the live exam.

alter table public.lessons add column if not exists is_free boolean not null default false;
alter table public.lessons add column if not exists description text check (description is null or char_length(description) <= 200);

create or replace function public.public_free_lessons()
returns table (title text, description text, video_url text)
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select l.title, l.description, nullif(btrim(l.youtube_url), '')
  from public.lessons l
  join public.courses c on c.id = l.course_id
  where l.published and l.is_free and c.published
    and (l.publish_at is null or l.publish_at <= now())
  order by c.grade, l.unit nulls last, l.position
  limit 60
$function$;
revoke all on function public.public_free_lessons() from public;
grant execute on function public.public_free_lessons() to anon, authenticated;

do $do$
declare
  v_id uuid; v_qid uuid; v_i int;
  v_q text[] := array[
    'She ____ to the hospital every morning.',
    'My brothers ____ at the charity on Fridays.',
    '____ your mother work in a clinic?',
    'He ____ drink coffee at night.',
    'Which sentence uses the Present Simple correctly?'];
  v_o text[] := array[
    '["goes","go","going","is go"]',
    '["volunteer","volunteers","volunteering","does volunteer"]',
    '["Do","Does","Is","Are"]',
    '["don''t","doesn''t","isn''t","not"]',
    '["The doctor check patients every day.","The doctor checks patients every day.","The doctor checking patients every day.","The doctor are check patients every day."]'];
  v_c int[] := array[0,0,1,1,1];
begin
  if exists (select 1 from public.lessons where title = 'المضارع البسيط (Present Simple)' and course_id = '344ff810-8e1c-464a-9155-a4577c1310ba') then
    return;
  end if;
  insert into public.lessons (course_id, title, youtube_url, unit, published, is_free, position, description, content)
  values ('344ff810-8e1c-464a-9155-a4577c1310ba', 'المضارع البسيط (Present Simple)', '', 1, true, true, 1,
    'تتعلم تستخدم المضارع البسيط للعادات والحقايق، مع أمثلة من عالم الرعاية والتمريض.',
    E'المضارع البسيط (Present Simple) بنستخدمه نتكلم عن الحاجات اللي بتحصل دايمًا أو بشكل متكرر، وعن الحقايق والعادات.\n\nالصيغة: الفاعل + الفعل زي ما هو. ومع He / She / It بنزوّد s في آخر الفعل. مثال: I help my friends. / She helps her friends.\n\nالنفي: do not (don''t) أو does not (doesn''t) + الفعل من غير s. مثال: They don''t work at night. / He doesn''t work at night.\n\nالسؤال: Do أو Does في الأول + الفاعل + الفعل من غير s. مثال: Do you volunteer on Fridays? / Does she volunteer on Fridays?\n\nكلمات بتساعدك تعرف إننا في المضارع البسيط: always, usually, often, sometimes, never, every day, on Fridays.\n\nملحوظة على الـ s: الأفعال اللي بتنتهي بـ o, s, sh, ch, x بنزوّد es (goes, watches). والأفعال اللي بتنتهي بحرف ساكن + y بنقلب الـ y إلى ies (study تبقى studies).\n\nمثال من موضوع الوحدة: A nurse takes care of patients every day. She checks their health and talks to their families.')
  returning id into v_id;

  for v_i in 1..array_length(v_q,1) loop
    insert into public.lesson_quiz_questions (lesson_id, position, question, options)
    values (v_id, v_i - 1, v_q[v_i], v_o[v_i]::jsonb) returning id into v_qid;
    insert into public.lesson_quiz_answers (question_id, correct_index) values (v_qid, v_c[v_i]);
  end loop;
end
$do$;
