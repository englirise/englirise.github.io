-- لوحة الترتيب: بنرجّع كمان is_me عشان صف الطالب نفسه يتعلّم في القايمة.
-- (الدالة بترجع أسماء أولى ونسب بس، ومفيش أي بيانات زيادة.)
drop function if exists public.grade_points_board(integer);
create function public.grade_points_board(p_limit integer default 20)
returns table(rnk integer, first_name text, points integer, is_me boolean)
language sql
stable security definer
set search_path to ''
as $function$
  with me as (select grade from public.profiles where id = auth.uid()),
  classmates as (
    select p.id, public.student_points(p.id) as pts
    from public.profiles p
    where auth.uid() is not null
      and public.student_points(p.id) > 0
      and p.grade = (select grade from me)
      and (select grade from me) is not null
      and coalesce(p.approved, true)
      and btrim(coalesce(p.full_name, '')) <> ''
      and not exists (select 1 from public.admins a where a.user_id = p.id)
      and not exists (select 1 from public.leaderboard_optout o where o.student_id = p.id)
  )
  select (row_number() over (order by c.pts desc, c.id))::int,
         coalesce(nullif(split_part(btrim(p.full_name), ' ', 1), ''), 'طالب'),
         c.pts,
         (c.id = auth.uid())
  from classmates c join public.profiles p on p.id = c.id
  order by c.pts desc, c.id
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$function$;
grant execute on function public.grade_points_board(integer) to authenticated;
