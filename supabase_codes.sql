-- Set 4: course activation codes. Courses flagged requires_code are only readable (lessons) by students who redeemed a code.
alter table public.courses add column if not exists requires_code boolean not null default false;

create table if not exists public.course_codes (
  code text primary key check (char_length(code) between 6 and 40),
  course_id uuid not null references public.courses(id) on delete cascade,
  student_id uuid references auth.users(id) on delete cascade,
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.course_codes enable row level security;
drop policy if exists "Admin manages course codes" on public.course_codes;
create policy "Admin manages course codes" on public.course_codes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table if not exists public.course_access (
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  granted_at timestamptz not null default now(),
  primary key (user_id, course_id)
);
alter table public.course_access enable row level security;
drop policy if exists "Students read own course access" on public.course_access;
create policy "Students read own course access" on public.course_access
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "Admin manages course access" on public.course_access;
create policy "Admin manages course access" on public.course_access
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.course_codes, public.course_access to authenticated;

-- Existing grade rule now applies to courses that do not need a code (all current courses default to false).
drop policy if exists "Students read own grade lessons" on public.lessons;
create policy "Students read own grade lessons" on public.lessons
  for select to authenticated
  using (published and exists (
    select 1 from public.courses c
    where c.id = lessons.course_id and c.published and c.requires_code = false
      and c.grade = (select p.grade from public.profiles p where p.id = auth.uid())
  ));
drop policy if exists "Students read activated course lessons" on public.lessons;
create policy "Students read activated course lessons" on public.lessons
  for select to authenticated
  using (published and exists (
    select 1 from public.course_access a join public.courses c on c.id = a.course_id
    where a.user_id = auth.uid() and a.course_id = lessons.course_id and c.published
  ));

create or replace function public.redeem_course_code(p_code text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v public.course_codes%rowtype;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v from public.course_codes where code = upper(btrim(p_code)) for update;
  if not found or v.redeemed_by is not null then raise exception 'invalid code'; end if;
  if v.student_id is not null and v.student_id <> auth.uid() then raise exception 'invalid code'; end if;
  update public.course_codes set redeemed_by = auth.uid(), redeemed_at = now() where code = v.code;
  insert into public.course_access (user_id, course_id) values (auth.uid(), v.course_id) on conflict do nothing;
  return v.course_id;
end $$;
revoke all on function public.redeem_course_code(text) from public, anon;
grant execute on function public.redeem_course_code(text) to authenticated;
