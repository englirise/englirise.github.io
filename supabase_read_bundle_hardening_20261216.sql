-- تحصين read_bundle: قايمة صريحة بالجداول والأعمدة اللي مسار الفتحة بيستخدمها
-- فعلاً، وسقوف على عدد الاستعلامات والصفوف والبايتات في النداء الواحد.
-- القايمة نفسها مش متاحة من الـAPI (RLS ومفيش صلاحيات ولا policies).

/* سكيمة مش معروضة على الـAPI: PostgREST بيعرض public بس، فالقايمة مش هتبقى
   جدول مقروء من /rest/v1. الفانكشن بتقراها بصلاحية المستدعي عادي. */
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create table if not exists private.read_bundle_allowlist (
  tbl text not null,
  col text not null,
  primary key (tbl, col)
);
revoke all on table private.read_bundle_allowlist from public;
grant select on table private.read_bundle_allowlist to anon, authenticated;

insert into private.read_bundle_allowlist (tbl, col) values
  ('admins','user_id'),
  ('announcements','body'),
  ('announcements','created_at'),
  ('announcements','id'),
  ('announcements','published'),
  ('app_settings','value'),
  ('assignments','due_at'),
  ('assignments','grade'),
  ('assignments','id'),
  ('assignments','published'),
  ('assignments','title'),
  ('canned_replies','body'),
  ('canned_replies','id'),
  ('canned_replies','title'),
  ('course_access','course_id'),
  ('course_access','granted_at'),
  ('course_access','user_id'),
  ('course_codes','code'),
  ('course_codes','course_id'),
  ('course_codes','created_at'),
  ('course_codes','redeemed_by'),
  ('course_codes','student_id'),
  ('course_groups','capacity'),
  ('course_groups','course_id'),
  ('course_groups','group_name'),
  ('course_groups','id'),
  ('course_groups','published'),
  ('course_groups','schedule_text'),
  ('courses','access_days'),
  ('courses','description'),
  ('courses','gate_lessons'),
  ('courses','grade'),
  ('courses','id'),
  ('courses','monthly_access_enabled'),
  ('courses','position'),
  ('courses','published'),
  ('courses','requires_code'),
  ('courses','title'),
  ('exam_answers','question_id'),
  ('exam_attempt_answers','exam_id'),
  ('exam_attempt_answers','is_correct'),
  ('exam_attempt_answers','question_id'),
  ('exam_attempt_answers','user_id'),
  ('exam_attempts','exam_id'),
  ('exam_attempts','expires_at'),
  ('exam_attempts','id'),
  ('exam_attempts','started_at'),
  ('exam_attempts','user_id'),
  ('exam_question_bank','correct_index'),
  ('exam_question_bank','difficulty'),
  ('exam_question_bank','explanation'),
  ('exam_question_bank','grade'),
  ('exam_question_bank','id'),
  ('exam_question_bank','options'),
  ('exam_question_bank','question'),
  ('exam_question_bank','unit'),
  ('exam_questions','exam_id'),
  ('exam_questions','id'),
  ('exam_questions','position'),
  ('exam_questions','question'),
  ('exam_results','created_at'),
  ('exam_results','exam_id'),
  ('exam_results','id'),
  ('exam_results','score'),
  ('exam_results','total'),
  ('exam_results','user_id'),
  ('exams','bank_difficulty'),
  ('exams','bank_draw_count'),
  ('exams','bank_unit'),
  ('exams','closes_at'),
  ('exams','description'),
  ('exams','duration_minutes'),
  ('exams','grade'),
  ('exams','id'),
  ('exams','opens_at'),
  ('exams','plan_month'),
  ('exams','position'),
  ('exams','published'),
  ('exams','shuffle_options'),
  ('exams','shuffle_questions'),
  ('exams','title'),
  ('favorites','kind'),
  ('favorites','ref_id'),
  ('lesson_dictation_results','lesson_id'),
  ('lesson_dictation_results','pct'),
  ('lesson_progress','completed_at'),
  ('lesson_progress','lesson_id'),
  ('lesson_progress','user_id'),
  ('lesson_questions','answer'),
  ('lesson_questions','answered_at'),
  ('lesson_questions','created_at'),
  ('lesson_questions','id'),
  ('lesson_questions','lesson_id'),
  ('lesson_questions','question'),
  ('lesson_questions','user_id'),
  ('lesson_ratings','lesson_id'),
  ('lesson_ratings','stars'),
  ('lessons','content'),
  ('lessons','course_id'),
  ('lessons','created_at'),
  ('lessons','has_video'),
  ('lessons','id'),
  ('lessons','is_free'),
  ('lessons','position'),
  ('lessons','published'),
  ('lessons','title'),
  ('lessons','unit'),
  ('live_sessions','capacity'),
  ('live_sessions','duration_minutes'),
  ('live_sessions','grade'),
  ('live_sessions','id'),
  ('live_sessions','published'),
  ('live_sessions','starts_at'),
  ('live_sessions','title'),
  ('mistake_notebook','correct_index'),
  ('mistake_notebook','options'),
  ('mistake_notebook','question'),
  ('mock_results','correct'),
  ('mock_results','created_at'),
  ('mock_results','seconds'),
  ('mock_results','total'),
  ('notify_prefs','enabled'),
  ('notify_prefs','last_seen'),
  ('parent_contacts','parent_phone'),
  ('parent_contacts','student_id'),
  ('parent_links','active'),
  ('parent_links','created_at'),
  ('parent_links','token'),
  ('parent_links','user_id'),
  ('parent_report_log','student_id'),
  ('parent_report_log','week_start'),
  ('past_paper_attempts','correct'),
  ('past_paper_attempts','created_at'),
  ('past_paper_attempts','paper_set_id'),
  ('past_paper_attempts','seconds'),
  ('past_paper_attempts','total'),
  ('past_paper_sets','duration_minutes'),
  ('past_paper_sets','grade'),
  ('past_paper_sets','id'),
  ('past_paper_sets','published'),
  ('past_paper_sets','session'),
  ('past_paper_sets','title'),
  ('past_paper_sets','year'),
  ('past_papers','correct_index'),
  ('past_papers','id'),
  ('past_papers','options'),
  ('past_papers','question'),
  ('past_papers','unit'),
  ('past_papers','year'),
  ('placement_questions','id'),
  ('placement_questions','position'),
  ('placement_questions','question'),
  ('profiles','approved'),
  ('profiles','contact_email'),
  ('profiles','created_at'),
  ('profiles','full_name'),
  ('profiles','grade'),
  ('profiles','id'),
  ('question_voice_replies','created_at'),
  ('question_voice_replies','duration_seconds'),
  ('question_voice_replies','id'),
  ('question_voice_replies','question_id'),
  ('question_voice_replies','storage_path'),
  ('review_items','due_at'),
  ('review_items','id'),
  ('review_items','options'),
  ('review_items','question'),
  ('review_items','streak'),
  ('rewards','active'),
  ('rewards','cost'),
  ('rewards','created_at'),
  ('rewards','id'),
  ('rewards','payload'),
  ('rewards','stock'),
  ('rewards','title'),
  ('saved_words','id'),
  ('saved_words','meaning'),
  ('saved_words','word'),
  ('streak_freezes','day'),
  ('student_month_access','expires_at'),
  ('student_month_access','month_no'),
  ('student_month_access','starts_at'),
  ('student_month_access','user_id'),
  ('student_profiles','avatar'),
  ('student_profiles','goal'),
  ('study_plan_tasks','day_date'),
  ('study_plan_tasks','done'),
  ('study_plan_tasks','kind'),
  ('study_plan_tasks','lesson_id'),
  ('study_plan_tasks','position'),
  ('study_plan_tasks','title'),
  ('study_sessions','created_at'),
  ('study_sessions','minutes'),
  ('suggestions','body'),
  ('suggestions','created_at'),
  ('suggestions','id'),
  ('suggestions','kind'),
  ('suggestions','user_id'),
  ('testimonials','author_label'),
  ('testimonials','body'),
  ('testimonials','result_text'),
  ('tickets','created_at'),
  ('tickets','id'),
  ('tickets','status'),
  ('tickets','subject'),
  ('video_summaries','body'),
  ('vocab_words','emoji'),
  ('vocab_words','id'),
  ('vocab_words','image_url'),
  ('vocab_words','meaning'),
  ('vocab_words','position'),
  ('vocab_words','unit'),
  ('vocab_words','word'),
  ('voice_recordings','created_at'),
  ('voice_recordings','feedback'),
  ('voice_recordings','id'),
  ('voice_recordings','lesson_id'),
  ('voice_recordings','storage_path'),
  ('voice_recordings','user_id'),
  ('weekly_lesson_plan','grade'),
  ('weekly_lesson_plan','id'),
  ('weekly_lesson_plan','lesson_id'),
  ('weekly_lesson_plan','position'),
  ('weekly_lesson_plan','week_start'),
  ('writing_prompts','prompt'),
  ('writing_submissions','body'),
  ('writing_submissions','created_at'),
  ('writing_submissions','feedback'),
  ('writing_submissions','id'),
  ('writing_submissions','user_id')
on conflict do nothing;


create or replace function private.col_ok(p_tbl text, p_col text)
returns boolean language sql stable
set search_path = public, private, pg_temp
as $$
  select exists (
    select 1 from pg_attribute at
    join pg_class cl on cl.oid = at.attrelid
    join pg_namespace ns on ns.oid = cl.relnamespace
    where ns.nspname = 'public' and cl.relname = p_tbl
      and at.attname = p_col and at.attnum > 0 and not at.attisdropped
  );
$$;
revoke all on function private.col_ok(text, text) from public;
grant execute on function private.col_ok(text, text) to anon, authenticated;

create or replace function public.read_bundle(p_requests jsonb)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $$
declare
  MAX_REQUESTS constant int := 25;
  MAX_ROWS     constant int := 4000;
  MAX_BYTES    constant int := 400000;
  MAX_LIMIT    constant int := 1000;
  req     jsonb;
  out_obj jsonb := '{}'::jsonb;
  v_tbl   text;
  v_key   text;
  v_cols  text;
  v_sql   text;
  where_sql text;
  ord_sql text;
  lim_sql text;
  filters jsonb;
  f       jsonb;
  v_col   text;
  v_op    text;
  v_val   text;
  v_rows  jsonb;
  n       int;
  total_rows  int := 0;
  total_bytes int := 0;
  budget_gone boolean := false;
begin
  if p_requests is null or jsonb_typeof(p_requests) <> 'array' then
    raise exception 'read_bundle: p_requests must be a json array';
  end if;
  if jsonb_array_length(p_requests) > MAX_REQUESTS then
    raise exception 'read_bundle: too many requests (max %)', MAX_REQUESTS;
  end if;

  for req in select value from jsonb_array_elements(p_requests) loop
    begin
    v_rows := null;
    v_tbl := req->>'t';
    v_key := coalesce(req->>'k', req->>'t');
    if budget_gone then
      out_obj := out_obj || jsonb_build_object(coalesce(v_key,'?'), null);
      continue;
    end if;
    if v_tbl is null or v_tbl !~ '^[a-z_][a-z0-9_]{1,40}$' then
      raise exception 'read_bundle: bad table name';
    end if;
    if not exists (select 1 from private.read_bundle_allowlist a where a.tbl = v_tbl) then
      raise exception 'read_bundle: table % not allowed', v_tbl;
    end if;

    v_cols := coalesce(req->>'c', '*');
    /* الأعمدة لازم تكون كلها في القايمة، وselect=* مش مسموح (بيرجع للطريق العادي) */
    if v_cols = '*' or v_cols !~ '^[a-z_][a-z0-9_]*(,[a-z_][a-z0-9_]*)*$' then
      raise exception 'read_bundle: column list not allowed';
    end if;
    if exists (
      select 1 from unnest(string_to_array(v_cols, ',')) as wanted(cname)
      where not private.col_ok(v_tbl, wanted.cname)
    ) then
      raise exception 'read_bundle: column not allowed';
    end if;

    where_sql := '';
    filters := coalesce(req->'f', '[]'::jsonb);
    if jsonb_typeof(filters) = 'array' then
      if jsonb_array_length(filters) > 6 then
        raise exception 'read_bundle: too many filters';
      end if;
      for f in select value from jsonb_array_elements(filters) loop
        v_col := f->>0;
        v_op  := f->>1;
        v_val := f->>2;
        if v_col is null or v_col !~ '^[a-z_][a-z0-9_]{0,40}$' then
          raise exception 'read_bundle: bad filter column';
        end if;
        if not private.col_ok(v_tbl, v_col) then
          raise exception 'read_bundle: filter column not allowed';
        end if;
        if v_op is null or v_op not in ('eq','neq','gt','gte','lt','lte','is','like','ilike') then
          raise exception 'read_bundle: bad operator';
        end if;
        if length(coalesce(v_val,'')) > 200 then
          raise exception 'read_bundle: filter value too long';
        end if;
        if v_op = 'is' then
          if lower(coalesce(v_val,'')) not in ('null','true','false','not.null') then
            raise exception 'read_bundle: bad is value';
          end if;
          where_sql := where_sql || ' and ' || quote_ident(v_col) || ' is ' ||
            case lower(v_val) when 'not.null' then 'not null' else lower(v_val) end;
        else
          where_sql := where_sql || ' and ' || quote_ident(v_col) || ' ' ||
            case v_op when 'eq' then '=' when 'neq' then '<>'
                       when 'gt' then '>' when 'gte' then '>='
                       when 'lt' then '<' when 'lte' then '<=' else v_op end
            || ' ' || quote_literal(v_val);
        end if;
      end loop;
    end if;

    ord_sql := '';
    if coalesce(req->>'o','') <> '' then
      declare
        piece text;
        parts text[] := string_to_array(req->>'o', ',');
        bits text[];
      begin
        if array_length(parts, 1) > 3 then
          raise exception 'read_bundle: too many order columns';
        end if;
        foreach piece in array parts loop
          piece := btrim(piece);
          if piece = '' then continue; end if;
          if piece !~ '^[a-z_][a-z0-9_]{0,40}(\.(asc|desc))?(\.nullsfirst|\.nullslast)?$' then
            raise exception 'read_bundle: bad order';
          end if;
          bits := string_to_array(piece, '.');
          if not private.col_ok(v_tbl, bits[1]) then
            raise exception 'read_bundle: order column not allowed';
          end if;
          ord_sql := ord_sql || case when ord_sql = '' then '' else ', ' end
            || quote_ident(bits[1])
            || coalesce(' ' || bits[2], '')
            || coalesce(' ' || replace(bits[3], 'nulls', 'nulls '), '');
        end loop;
        if ord_sql <> '' then ord_sql := ' order by ' || ord_sql; end if;
      end;
    end if;

    lim_sql := '';
    n := nullif(req->>'l','')::int;
    if n is not null then lim_sql := ' limit ' || greatest(0, least(n, MAX_LIMIT)); end if;
    n := nullif(req->>'s','')::int;
    if n is not null then lim_sql := lim_sql || ' offset ' || greatest(0, n); end if;

    v_sql := format('select coalesce(json_agg(row_to_json(x)), ''[]''::json) from (select %s from public.%I where true %s%s%s) x',
                    v_cols, v_tbl, where_sql, ord_sql, lim_sql);
    execute v_sql into v_rows;

    if v_rows is not null then
      total_rows := total_rows + jsonb_array_length(v_rows);
      total_bytes := total_bytes + length(v_rows::text);
      if total_rows > MAX_ROWS or total_bytes > MAX_BYTES then
        /* الميزانية خلصت: الطلب ده واللي بعده يرجعوا للطريق العادي */
        budget_gone := true;
        v_rows := null;
      end if;
    end if;
    out_obj := out_obj || jsonb_build_object(v_key, v_rows);
    exception when others then
      /* طلب واحد بايظ مبيرجّعش الفانكشن كلها: بيرجع null للطلب ده بس،
         والعميل بيقراه بالطريق العادي. */
      out_obj := out_obj || jsonb_build_object(coalesce(v_key, '?'), null);
    end;
  end loop;

  return out_obj;
end;
$$;

revoke all on function public.read_bundle(jsonb) from public;
grant execute on function public.read_bundle(jsonb) to anon, authenticated;
