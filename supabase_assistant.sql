-- Set 4: assistant-teacher role. An assistant can only list submissions (first name, answer, score, feedback) and grade them, through two RPCs. No table access to anything else.
create table if not exists public.assistants (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.assistants enable row level security;
drop policy if exists "Admin manages assistants" on public.assistants;
create policy "Admin manages assistants" on public.assistants
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Assistant reads own row" on public.assistants;
create policy "Assistant reads own row" on public.assistants
  for select to authenticated using (user_id = auth.uid());
grant select, insert, update, delete on public.assistants to authenticated;

create or replace function public.am_assistant()
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.assistants where user_id = auth.uid());
$$;
revoke all on function public.am_assistant() from public, anon;
grant execute on function public.am_assistant() to authenticated;

create or replace function public.assistant_submissions()
returns table (id uuid, assignment_title text, first_name text, answer_text text, has_file boolean, score numeric, feedback text, submitted_at timestamptz)
language plpgsql security definer stable set search_path = public as $$
begin
  if not public.am_assistant() then raise exception 'not allowed'; end if;
  return query
    select s.id, a.title::text, split_part(coalesce(p.full_name, ''), ' ', 1), s.answer_text::text,
           (s.storage_path is not null), s.score::numeric, s.feedback::text, s.submitted_at
    from public.assignment_submissions s
    join public.assignments a on a.id = s.assignment_id
    left join public.profiles p on p.id = s.user_id
    order by s.graded_at is not null, s.submitted_at desc
    limit 100;
end $$;
revoke all on function public.assistant_submissions() from public, anon;
grant execute on function public.assistant_submissions() to authenticated;

create or replace function public.assistant_grade(p_id uuid, p_score numeric, p_feedback text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.am_assistant() then raise exception 'not allowed'; end if;
  if p_score is null or p_score < 0 or p_score > 1000 then raise exception 'bad score'; end if;
  update public.assignment_submissions
     set score = p_score, feedback = nullif(left(btrim(coalesce(p_feedback, '')), 2000), ''), graded_at = now()
   where id = p_id;
end $$;
revoke all on function public.assistant_grade(uuid, numeric, text) from public, anon;
grant execute on function public.assistant_grade(uuid, numeric, text) to authenticated;
