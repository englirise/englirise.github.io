-- Month cards: one subscription option (عادي) with one price.
-- The month cards in course.html used to offer two options, عادي and مراجعة,
-- each with its own price (body = {"image","normal","review"}). مراجعة is gone:
-- student_month_access has no plan type, so the second option only ever changed
-- the price shown and the WhatsApp message text. Nothing else reads it.
-- This migration drops the second price from the editor function and from the
-- stored card bodies. It does not touch student access rows or lesson progress.

drop function if exists public.admin_set_month_card(text, text, text, text, text, text);

create or replace function public.admin_set_month_card(
  p_slug text,
  p_title text default null,
  p_subtitle text default null,
  p_image text default null,
  p_normal text default null
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not exists (select 1 from public.admins a where a.user_id = v_uid) then
    return jsonb_build_object('ok', false, 'reason', 'not_admin');
  end if;
  if p_slug is null or p_slug !~ '^month[1-3]$' then
    return jsonb_build_object('ok', false, 'reason', 'bad_slug');
  end if;
  insert into public.pricing_plans (slug, title, subtitle, price_text, body, kind, position)
  values (
    p_slug,
    nullif(p_title, ''),
    nullif(p_subtitle, ''),
    nullif(p_normal, ''),
    jsonb_build_object('image', p_image, 'normal', p_normal)::text,
    'month',
    substring(p_slug from 6)::int
  )
  on conflict (slug) do update set
    title = coalesce(nullif(excluded.title, ''), public.pricing_plans.title),
    subtitle = coalesce(nullif(excluded.subtitle, ''), public.pricing_plans.subtitle),
    price_text = coalesce(nullif(excluded.price_text, ''), public.pricing_plans.price_text),
    body = excluded.body,
    kind = 'month',
    position = excluded.position;
  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.admin_set_month_card(text, text, text, text, text) to authenticated;

-- Drop the leftover review price from the cards already saved.
do $$
declare
  r record;
begin
  for r in select slug, body from public.pricing_plans
            where slug ~ '^month[1-3]$' and body is not null loop
    begin
      if left(btrim(r.body), 1) = '{' and (r.body::jsonb ? 'review') then
        update public.pricing_plans set body = (r.body::jsonb - 'review')::text where slug = r.slug;
      end if;
    exception when others then
      null;
    end;
  end loop;
end;
$$;
