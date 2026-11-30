-- Englirise: parent phone number per student (admin only).
-- How to run: Supabase > SQL Editor > New query > paste this whole file > Run.
-- Safe to run twice. Adds ONE new table. No existing table or row is changed.
-- Why a separate table and not a column on profiles: profiles lets each student read and
-- update their own row, so a column there would be readable/editable by the student.
-- This table has admin-only policies and no student access at all.

create table if not exists public.parent_contacts (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  parent_phone text not null check (parent_phone ~ '^201[0125][0-9]{8}$'),
  updated_at timestamptz not null default now()
);

alter table public.parent_contacts enable row level security;

drop policy if exists "Admins manage parent contacts" on public.parent_contacts;
create policy "Admins manage parent contacts"
on public.parent_contacts for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- No grants to anon. Table privileges for authenticated are limited by the policy above.
revoke all on public.parent_contacts from anon;

-- Check after running (optional): as a student this must return 0 rows, as admin it returns saved numbers.
-- select * from public.parent_contacts;
