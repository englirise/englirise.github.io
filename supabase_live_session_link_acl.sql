-- Apply ONLY after publishing the frontend that reads meeting URLs through
-- public.live_session_meeting_url and exports sessions through
-- public.admin_export_live_sessions. Applying earlier breaks the old client,
-- which directly selects meeting_url.
revoke select on table public.live_sessions from public, anon, authenticated;
grant select (id, grade, title, description, starts_at, duration_minutes, capacity, published, created_at)
  on table public.live_sessions to authenticated;
