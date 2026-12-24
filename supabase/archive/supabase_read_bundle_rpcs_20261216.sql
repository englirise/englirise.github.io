-- مقترح (لسه ماتطبقش): تقليل مسارات الشبكة لصفحة الكورس
-- المشكلة المقاسة: كل مسار جديد للـSupabase بيكلف ٧-١٠ ثواني من المتصفح السحابي
-- (أول طلب)، ونفس المسار بعد كده ٠.٩ ثانية. الصفحة بتفتح ٤٣ مسار مختلف،
-- منهم ~٢٠ مسار RPC للهوية. تجميعهم في مسار واحد بيوفر عشرات الثواني.

-- 1) جداول ناقصة في قايمة read_bundle (كانت بترجع لطلبات لوحدها)
insert into private.read_bundle_allowlist (tbl, col)
select t.tbl, c.col
from (values ('exam_written_answers'), ('assignment_submissions'),
             ('daily_challenge_results'), ('leaderboard_optout'), ('lesson_quiz_results')) as t(tbl)
cross join lateral (
  select column_name as col from information_schema.columns
  where table_schema = 'public' and table_name = t.tbl
) c
on conflict do nothing;

-- 2) دالة واحدة تجمّع قراءات الهوية (my_looks, my_bonus, my_mistakes ...)
--    بدل ٢٠ مسار /rest/v1/rpc/<name> مختلف. نفس الصلاحيات: بتنفّذ الدالة
--    الأصلية بـ auth.uid() بتاع المستدعي (security invoker)، فمفيش أي توسيع وصول.
create table if not exists private.bundle_rpc_allowlist (name text primary key);
insert into private.bundle_rpc_allowlist (name) values
  ('am_i_admin'), ('my_permissions'), ('my_bonus'), ('my_points_balance'),
  ('my_mistakes'), ('my_exam_mistakes'), ('my_looks'), ('my_study_group'),
  ('my_attendance'), ('my_referral'), ('my_skill_report'), ('my_month_access'),
  ('my_parent_phone'), ('current_story'), ('daily_word'), ('review_due'),
  ('weekly_snapshot'), ('weekly_challenge_board'), ('top_wrong_questions'),
  ('student_exam_analytics'), ('public_pricing'), ('course_grade_bundle')
on conflict do nothing;

create or replace function public.read_bundle_rpcs(p_names jsonb)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $fn$
declare
  MAX_NAMES constant int := 30;
  nm text;
  out_obj jsonb := '{}'::jsonb;
  res jsonb;
begin
  if p_names is null or jsonb_typeof(p_names) <> 'array' then
    raise exception 'read_bundle_rpcs: p_names must be a json array';
  end if;
  if jsonb_array_length(p_names) > MAX_NAMES then
    raise exception 'read_bundle_rpcs: too many names (max %)', MAX_NAMES;
  end if;
  for nm in select value #>> '{}' from jsonb_array_elements(p_names) loop
    if nm is null or nm !~ '^[a-z_][a-z0-9_]{1,40}$' then
      raise exception 'read_bundle_rpcs: bad name';
    end if;
    if not exists (select 1 from private.bundle_rpc_allowlist a where a.name = nm) then
      raise exception 'read_bundle_rpcs: % not allowed', nm;
    end if;
    begin
      execute format('select to_jsonb(r) from public.%I() r', nm) into res;
    exception when others then
      res := null;
    end;
    out_obj := out_obj || jsonb_build_object(nm, res);
  end loop;
  return out_obj;
end;
$fn$;

revoke all on function public.read_bundle_rpcs(jsonb) from public;
grant execute on function public.read_bundle_rpcs(jsonb) to authenticated;

-- rollback:
--   drop function if exists public.read_bundle_rpcs(jsonb);
--   drop table if exists private.bundle_rpc_allowlist;
--   delete from private.read_bundle_allowlist where tbl in
--     ('exam_written_answers','assignment_submissions','daily_challenge_results',
--      'leaderboard_optout','lesson_quiz_results');
