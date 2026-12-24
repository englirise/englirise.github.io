-- قراءة الصفحة في طلب واحد: دالة قراءة فقط، SECURITY INVOKER (RLS بيطبّق
-- على المستدعي زي أي قراءة عادية)، ومفيش أي كتابة ولا DDL جوّاها.
-- كل قيمة بتتحط بـ quote_literal وكل اسم جدول/عمود بـ quote_ident،
-- والأوبريتور لازم يكون من قايمة مسموحة. مفيش SQL من العميل بيتنفّذ زي ما هو.

create or replace function public.read_bundle(p_requests jsonb)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $$
declare
  req     jsonb;
  out_obj jsonb := '{}'::jsonb;
  tbl     text;
  key     text;
  cols    text;
  sql     text;
  where_sql text;
  ord_sql text;
  lim_sql text;
  filters jsonb;
  f       jsonb;
  col     text;
  op      text;
  val     text;
  rows    jsonb;
  n       int;
begin
  if p_requests is null or jsonb_typeof(p_requests) <> 'array' then
    raise exception 'read_bundle: p_requests must be a json array';
  end if;
  if jsonb_array_length(p_requests) > 60 then
    raise exception 'read_bundle: too many requests';
  end if;

  for req in select value from jsonb_array_elements(p_requests) loop
    begin
    rows := null;
    tbl := req->>'t';
    key := coalesce(req->>'k', tbl);
    if tbl is null or tbl !~ '^[a-z_][a-z0-9_]{1,40}$' then
      raise exception 'read_bundle: bad table name';
    end if;
    -- جداول public بس، ومش views (الـview ممكن يتخطى RLS)
    if not exists (
      select 1 from pg_class c join pg_namespace ns on ns.oid = c.relnamespace
      where ns.nspname = 'public' and c.relname = tbl and c.relkind in ('r','v','m','p')
    ) then
      raise exception 'read_bundle: unknown table %', tbl;
    end if;

    cols := coalesce(req->>'c', '*');
    if cols <> '*' and cols !~ '^[a-z_][a-z0-9_]*(,[a-z_][a-z0-9_]*)*$' then
      raise exception 'read_bundle: bad column list';
    end if;

    where_sql := '';
    filters := coalesce(req->'f', '[]'::jsonb);
    if jsonb_typeof(filters) = 'array' then
      for f in select value from jsonb_array_elements(filters) loop
        col := f->>0;
        op  := f->>1;
        val := f->>2;
        if col is null or col !~ '^[a-z_][a-z0-9_]{0,40}$' then
          raise exception 'read_bundle: bad filter column';
        end if;
        if op is null or op not in ('eq','neq','gt','gte','lt','lte','is','like','ilike') then
          raise exception 'read_bundle: bad operator';
        end if;
        if op = 'is' then
          if lower(coalesce(val,'')) not in ('null','true','false','not.null') then
            raise exception 'read_bundle: bad is value';
          end if;
          where_sql := where_sql || ' and ' || quote_ident(col) || ' is ' ||
            case lower(val) when 'not.null' then 'not null' else lower(val) end;
        else
          where_sql := where_sql || ' and ' || quote_ident(col) || ' ' ||
            case op when 'eq' then '=' when 'neq' then '<>'
                    when 'gt' then '>' when 'gte' then '>='
                    when 'lt' then '<' when 'lte' then '<=' else op end
            || ' ' || quote_literal(val);
        end if;
      end loop;
    end if;

    ord_sql := '';
    if coalesce(req->>'o','') <> '' then
      declare
        piece text;
        parts text[] := string_to_array(req->>'o', ',');
      begin
        foreach piece in array parts loop
          piece := btrim(piece);
          if piece = '' then continue; end if;
          if piece !~ '^[a-z_][a-z0-9_]{0,40}(\.(asc|desc))?(\.nullsfirst|\.nullslast)?$' then
            raise exception 'read_bundle: bad order';
          end if;
          declare
            bits text[] := string_to_array(piece, '.');
          begin
            ord_sql := ord_sql || case when ord_sql = '' then '' else ', ' end
              || quote_ident(bits[1])
              || coalesce(' ' || bits[2], '')
              || coalesce(' ' || replace(bits[3], 'nulls', 'nulls '), '');
          end;
        end loop;
        if ord_sql <> '' then ord_sql := ' order by ' || ord_sql; end if;
      end;
    end if;

    lim_sql := '';
    n := nullif(req->>'l','')::int;
    if n is not null then lim_sql := ' limit ' || greatest(0, least(n, 5000)); end if;
    n := nullif(req->>'s','')::int;
    if n is not null then lim_sql := lim_sql || ' offset ' || greatest(0, n); end if;

    sql := format('select coalesce(json_agg(row_to_json(x)), ''[]''::json) from (select %s from public.%I where true %s%s%s) x',
                  cols, tbl, where_sql, ord_sql, lim_sql);
    execute sql into rows;
    out_obj := out_obj || jsonb_build_object(key, rows);
    exception when others then
      /* طلب واحد بايظ (جدول/عمود مش موجود، صلاحية، فلتر غلط) مبيرجّعش
         الفانكشن كلها: بيرجع null للطلب ده بس، والعميل بيقراه بالطريق العادي. */
      out_obj := out_obj || jsonb_build_object(coalesce(key, '?'), null);
    end;
  end loop;

  return out_obj;
end;
$$;

revoke all on function public.read_bundle(jsonb) from public;
grant execute on function public.read_bundle(jsonb) to anon, authenticated;
