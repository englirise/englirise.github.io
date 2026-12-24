-- مقترح (لسه ماتطبقش) — read_bundle تدعم فلتر in
-- ده نفس تعريف الدالة اللي على الداتابيز النهاردة بالحرف (164 سطر، security
-- invoker، نفس الحدود)، مضاف عليه فرع واحد: فلتر in بقايمة JSON بدل نص
-- PostgREST. كل قيمة بتتحط بـquote_literal، والعدد محدود بـ200، وطول القيمة
-- 200 حرف، وعمود الفلتر لازم يعدي private.col_ok زي باقي الفلاتر.
-- السبب: ~12 قراءة على الشاشة الأولى بتستخدم in.(...) وبتخرج كل واحدة على
-- مسار منفصل، وكل مسار جديد بيكلف 7-10 ثواني أول مرة على شبكة بطيئة.

CREATE OR REPLACE FUNCTION public.read_bundle(p_requests jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  MAX_REQUESTS constant int := 25;
  MAX_ROWS     constant int := 4000;
  MAX_BYTES    constant int := 400000;
  MAX_LIMIT    constant int := 1000;
  MAX_IN       constant int := 200;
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
  v_list  text;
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
        /* ---- الجديد: فلتر in بقايمة JSON (مش نص PostgREST) ---- */
        if v_op = 'in' then
          if jsonb_typeof(f->2) <> 'array' then
            raise exception 'read_bundle: in filter needs an array';
          end if;
          if jsonb_array_length(f->2) = 0 then
            raise exception 'read_bundle: empty in list';
          end if;
          if jsonb_array_length(f->2) > MAX_IN then
            raise exception 'read_bundle: in list too long (max %)', MAX_IN;
          end if;
          if exists (select 1 from jsonb_array_elements_text(f->2) x where length(x) > 200) then
            raise exception 'read_bundle: in value too long';
          end if;
          select string_agg(quote_literal(x), ',') into v_list
          from jsonb_array_elements_text(f->2) x;
          where_sql := where_sql || ' and ' || quote_ident(v_col) || ' in (' || v_list || ')';
          continue;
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
$function$


