-- Limit authenticated notification writes to the read-state field.
-- Notification rows are inserted by trusted database event triggers.

revoke insert, update, delete on public.notifications
  from public, anon, authenticated;

grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
