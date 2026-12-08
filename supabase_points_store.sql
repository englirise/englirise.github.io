-- Englirise: points store (استبدال النقاط).
-- ADDITIVE ONLY: two new tables, their own RLS policies, and three new functions.
-- No existing table, column, row or policy is touched, and nothing about the current
-- points/level maths in the student card changes: the same formula is computed here,
-- server-side, so a redemption cannot be faked from the browser.
-- Points formula, exactly the one the "نقاطك" card shows the student: 10 per finished
-- lesson, 20 per exam plus up to 30 by score, 1 per 5 minutes of study. Referral points
-- stay out of this balance on purpose, so the number here always matches that card.
-- The reward catalog is data, not code: the teacher creates rewards (title, cost, kind)
-- in the admin panel, so what a point buys is his decision, not something baked in here.
-- Rollback: supabase_points_store_rollback.sql
create table if not exists public.rewards (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  cost int not null check (cost > 0),
  kind text not null default 'coupon',          -- coupon | unlock | badge | other
  payload jsonb not null default '{}'::jsonb,   -- e.g. {"code":"..."} or {"course_id":"..."}
  active boolean not null default true,
  stock int,                                    -- null = unlimited
  position int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.rewards enable row level security;
drop policy if exists "Students read active rewards" on public.rewards;
create policy "Students read active rewards" on public.rewards
  for select to authenticated using (active or public.is_admin());
drop policy if exists "Admins manage rewards" on public.rewards;
create policy "Admins manage rewards" on public.rewards
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.rewards from anon;
grant select, insert, update, delete on public.rewards to authenticated;

create table if not exists public.reward_redemptions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  reward_id uuid not null references public.rewards(id) on delete restrict,
  cost int not null,
  status text not null default 'pending',       -- pending | delivered | cancelled
  note text,
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);
alter table public.reward_redemptions enable row level security;
drop policy if exists "Students read own redemptions" on public.reward_redemptions;
create policy "Students read own redemptions" on public.reward_redemptions
  for select to authenticated using (student_id = auth.uid() or public.is_admin());
drop policy if exists "Admins manage redemptions" on public.reward_redemptions;
create policy "Admins manage redemptions" on public.reward_redemptions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.reward_redemptions from anon;
grant select, insert, update, delete on public.reward_redemptions to authenticated;

-- Earned points for a student, computed server-side.
create or replace function public.student_points(p_uid uuid)
returns int language sql stable security definer set search_path = public as $$
  select coalesce((
    select count(*) * 10 from public.lesson_progress where user_id = p_uid
  ), 0)
  + coalesce((
    select count(*) * 20 + coalesce(sum(case when total > 0 then round(score * 30.0 / total) else 0 end), 0)
    from public.exam_results where user_id = p_uid
  ), 0)
  + coalesce((
    select sum(floor(minutes / 5.0)) from public.study_sessions where user_id = p_uid
  ), 0)::int;
$$;
revoke all on function public.student_points(uuid) from public, anon;

-- My balance: earned, spent, available.
create or replace function public.my_points_balance()
returns jsonb language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() as uid)
  select jsonb_build_object(
    'earned', public.student_points((select uid from me)),
    'spent', coalesce((select sum(cost) from public.reward_redemptions
                       where student_id = (select uid from me) and status <> 'cancelled'), 0),
    'pending', coalesce((select count(*) from public.reward_redemptions
                       where student_id = (select uid from me) and status = 'pending'), 0),
    'available', public.student_points((select uid from me))
                 - coalesce((select sum(cost) from public.reward_redemptions
                             where student_id = (select uid from me) and status <> 'cancelled'), 0)
  )
  where (select uid from me) is not null;
$$;
revoke all on function public.my_points_balance() from public, anon;
grant execute on function public.my_points_balance() to authenticated;

-- Redeem: checks the balance server-side, respects stock, writes one row.
create or replace function public.redeem_reward(p_reward_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_r public.rewards%rowtype;
  v_earned int;
  v_spent int;
  v_id uuid;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  select * into v_r from public.rewards where id = p_reward_id for update;
  if not found or not v_r.active then
    return jsonb_build_object('ok', false, 'error', 'not_available');
  end if;
  if v_r.stock is not null and v_r.stock <= 0 then
    return jsonb_build_object('ok', false, 'error', 'out_of_stock');
  end if;
  v_earned := public.student_points(v_uid);
  select coalesce(sum(cost), 0) into v_spent from public.reward_redemptions
    where student_id = v_uid and status <> 'cancelled';
  if v_earned - v_spent < v_r.cost then
    return jsonb_build_object('ok', false, 'error', 'not_enough_points',
                              'needed', v_r.cost, 'balance', v_earned - v_spent);
  end if;
  insert into public.reward_redemptions(student_id, reward_id, cost)
    values (v_uid, v_r.id, v_r.cost) returning id into v_id;
  if v_r.stock is not null then
    update public.rewards set stock = stock - 1 where id = v_r.id;
  end if;
  return jsonb_build_object('ok', true, 'redemption_id', v_id, 'cost', v_r.cost,
                            'balance', v_earned - v_spent - v_r.cost);
end;
$$;
revoke all on function public.redeem_reward(uuid) from public, anon;
grant execute on function public.redeem_reward(uuid) to authenticated;

-- Check after running (as a student): select public.my_points_balance();
-- and: select * from public.rewards; must show only active rewards.
-- As a student: select * from public.reward_redemptions; must show only that student's own rows.
