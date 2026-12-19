-- معاينة مجانية للزوار: أول قاعدة نحوية وأول نموذج كتابة بس، عشان الصفحتين
-- يبقوا مفيدين لجوجل والزائر، والباقي يفضل ورا تسجيل الدخول.
create or replace function public.public_grammar_preview()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(t), '[]'::jsonb) from (
    select slug, title, summary, body, position
    from public.grammar_ref
    where published
    order by position
    limit 1
  ) t;
$$;
grant execute on function public.public_grammar_preview() to anon, authenticated;

create or replace function public.public_writing_preview()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(t), '[]'::jsonb) from (
    select slug, title, prompt as summary, prompt, model, marker, tips, kind, words, position
    from public.writing_models
    where published
    order by position
    limit 1
  ) t;
$$;
grant execute on function public.public_writing_preview() to anon, authenticated;
