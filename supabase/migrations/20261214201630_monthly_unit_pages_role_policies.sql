-- Split unit-page gates by role so anonymous visitors never need EXECUTE
-- on authenticated-only entitlement/admin helper functions.
drop policy if exists "Monthly subscription gate unit pages" on public.unit_pages;

create policy "Monthly subscription gate unit pages anon"
  on public.unit_pages as restrictive
  for select to anon
  using (
    grade <> 'grade12'
    or not exists (
      select 1 from public.courses c
      where c.grade = 'grade12'
        and c.published = true
        and c.monthly_access_enabled = true
    )
  );

create policy "Monthly subscription gate unit pages students"
  on public.unit_pages as restrictive
  for select to authenticated
  using (
    grade <> 'grade12'
    or not exists (
      select 1 from public.courses c
      where c.grade = 'grade12'
        and c.published = true
        and c.monthly_access_enabled = true
    )
    or public.is_admin()
    or exists (
      select 1 from public.courses c
      where c.grade = 'grade12'
        and c.published = true
        and c.monthly_access_enabled = true
        and public.has_active_month_access(c.id, unit::integer)
    )
  );
