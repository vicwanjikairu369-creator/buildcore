grant update (
  division,
  priority,
  assigned_team_member_user_id,
  follow_up_at
) on public.service_enquiries to authenticated;

create policy "service_enquiries_select_assigned_participants"
  on public.service_enquiries
  for select
  to authenticated
  using (
    public.is_current_user_administrator()
    or assigned_provider_user_id = auth.uid()
    or assigned_team_member_user_id = auth.uid()
  );

create policy "service_enquiries_update_assigned_participants"
  on public.service_enquiries
  for update
  to authenticated
  using (
    public.is_current_user_administrator()
    or assigned_provider_user_id = auth.uid()
    or assigned_team_member_user_id = auth.uid()
  )
  with check (
    public.is_current_user_administrator()
    or assigned_provider_user_id = auth.uid()
    or assigned_team_member_user_id = auth.uid()
  );

create or replace function public.crm_protect_internal_enquiry_fields()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;

  if public.is_current_user_administrator() then
    return new;
  end if;

  if new.assigned_provider_user_id is distinct from old.assigned_provider_user_id
    or new.assigned_team_member_user_id is distinct from old.assigned_team_member_user_id
    or new.source_type is distinct from old.source_type
    or new.source_id is distinct from old.source_id
    or new.duplicate_signature is distinct from old.duplicate_signature
    or new.customer_contact is distinct from old.customer_contact then
    raise exception 'Only administrators may change internal enquiry assignments or source data';
  end if;

  if auth.uid() = old.customer_user_id
    and (
      (
        new.status is distinct from old.status
        and not (
          (old.status in ('new', 'open') and new.status in ('cancelled', 'closed'))
          or (old.status = 'responded' and new.status = 'closed')
        )
      )
      or
      new.priority is distinct from old.priority
      or new.follow_up_at is distinct from old.follow_up_at
      or new.division is distinct from old.division
    ) then
    raise exception 'Customers cannot change internal CRM fields';
  end if;

  return new;
end;
$$;

revoke all on function public.crm_protect_internal_enquiry_fields()
  from public, anon, authenticated;

drop trigger if exists service_enquiries_protect_internal_fields
  on public.service_enquiries;
create trigger service_enquiries_protect_internal_fields
  before update on public.service_enquiries
  for each row execute function public.crm_protect_internal_enquiry_fields();
