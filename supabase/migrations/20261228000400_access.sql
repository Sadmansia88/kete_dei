-- Kete Dei · 4/6 · grants and Row Level Security. Everything is denied unless a line here allows it.
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;

revoke all on all functions in schema private from public;
grant usage on schema private to anon, authenticated;
grant execute on function
  private.is_super_admin(), private.has_salon_role(uuid, public.salon_role[]), private.is_salon_member(uuid),
  private.salon_is_public(uuid), private.is_own_barber(uuid), private.can_view_booking(uuid),
  private.shares_salon_as_manager(uuid), private.confirmed_email()
to anon, authenticated;

do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

-- Reading
grant select on public.divisions, public.districts, public.salons, public.services, public.barbers,
  public.barber_services, public.business_hours, public.salon_closures, public.barber_shifts,
  public.reviews, public.subscription_plans to anon, authenticated;
grant select on public.profiles, public.salon_verifications, public.salon_members, public.salon_invitations,
  public.bookings, public.booking_items, public.queues, public.queue_tickets, public.queue_events,
  public.appointment_slots, public.favorites, public.notifications,
  public.salon_subscriptions, public.complaints, public.audit_logs to authenticated;
-- gateway_payload is deliberately left out.
grant select (id, salon_id, booking_id, method, status, amount_bdt, gateway_ref, verified_at, recorded_by, created_at, updated_at)
  on public.payments to authenticated;

-- Writing: only these columns. Role, status and money columns change through functions alone.
grant update (full_name, phone, locale) on public.profiles to authenticated;
grant update (name, name_bn, description, audience, phone, district_id, area, address_line, latitude, longitude, auto_confirm_appointments)
  on public.salons to authenticated;
grant update (contact_name, trade_license_no) on public.salon_verifications to authenticated;
grant update (role), delete on public.salon_members to authenticated;
grant insert (salon_id, email, role, invited_by), delete on public.salon_invitations to authenticated;
grant insert (salon_id, name, name_bn, description, price_bdt, duration_minutes, is_active),
      update (name, name_bn, description, price_bdt, duration_minutes, is_active, archived_at) on public.services to authenticated;
grant insert (salon_id, profile_id, display_name, bio, is_active),
      update (profile_id, display_name, bio, is_active, archived_at) on public.barbers to authenticated;
grant insert, delete on public.barber_services to authenticated;
grant insert, update on public.business_hours to authenticated;
grant insert (salon_id, closed_on, reason), delete on public.salon_closures to authenticated;
grant insert (salon_id, barber_id, weekday, starts_at, ends_at, break_start, break_end),
      update (starts_at, ends_at, break_start, break_end), delete on public.barber_shifts to authenticated;
grant insert (profile_id, salon_id), delete on public.favorites to authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy "reference data is public" on public.divisions for select using (true);
create policy "reference data is public" on public.districts for select using (true);
create policy "active plans are public" on public.subscription_plans for select using (is_active or (select private.is_super_admin()));

create policy "read own, staff of my salon, or as admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_super_admin()) or private.shares_salon_as_manager(id));
create policy "update own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "read approved, own, or as admin" on public.salons for select
  using (status = 'approved' or private.is_salon_member(id) or (select private.is_super_admin()));
create policy "managers update" on public.salons for update to authenticated
  using (private.has_salon_role(id, '{owner,manager}')) with check (private.has_salon_role(id, '{owner,manager}'));

create policy "owner or admin reads" on public.salon_verifications for select to authenticated
  using (private.has_salon_role(salon_id, '{owner}') or (select private.is_super_admin()));
create policy "owner updates" on public.salon_verifications for update to authenticated
  using (private.has_salon_role(salon_id, '{owner}')) with check (private.has_salon_role(salon_id, '{owner}'));

create policy "colleagues or admin read" on public.salon_members for select to authenticated
  using (profile_id = (select auth.uid()) or private.is_salon_member(salon_id) or (select private.is_super_admin()));
create policy "owner changes roles" on public.salon_members for update to authenticated
  using (private.has_salon_role(salon_id, '{owner}')) with check (private.has_salon_role(salon_id, '{owner}'));
create policy "owner removes, anyone may leave" on public.salon_members for delete to authenticated
  using (profile_id = (select auth.uid()) or private.has_salon_role(salon_id, '{owner}'));

create policy "owner or invitee reads" on public.salon_invitations for select to authenticated
  using (private.has_salon_role(salon_id, '{owner}') or email = (select private.confirmed_email()));
create policy "owner invites" on public.salon_invitations for insert to authenticated
  with check (private.has_salon_role(salon_id, '{owner}') and invited_by = (select auth.uid()));
create policy "owner withdraws" on public.salon_invitations for delete to authenticated
  using (private.has_salon_role(salon_id, '{owner}') and accepted_at is null);

create policy "read public or own salon" on public.services for select
  using ((is_active and archived_at is null and private.salon_is_public(salon_id))
         or private.is_salon_member(salon_id) or (select private.is_super_admin()));
create policy "managers insert" on public.services for insert to authenticated with check (private.has_salon_role(salon_id, '{owner,manager}'));
create policy "managers update" on public.services for update to authenticated
  using (private.has_salon_role(salon_id, '{owner,manager}')) with check (private.has_salon_role(salon_id, '{owner,manager}'));

create policy "read public or own salon" on public.barbers for select
  using ((is_active and archived_at is null and private.salon_is_public(salon_id))
         or private.is_salon_member(salon_id) or (select private.is_super_admin()));
create policy "managers insert" on public.barbers for insert to authenticated with check (private.has_salon_role(salon_id, '{owner,manager}'));
create policy "managers update" on public.barbers for update to authenticated
  using (private.has_salon_role(salon_id, '{owner,manager}')) with check (private.has_salon_role(salon_id, '{owner,manager}'));

do $$ declare t text; begin
  foreach t in array array['barber_services','business_hours','salon_closures','barber_shifts'] loop
    execute format($p$create policy "read public or own salon" on public.%I for select
      using (private.salon_is_public(salon_id) or private.is_salon_member(salon_id) or (select private.is_super_admin()))$p$, t);
    execute format($p$create policy "managers write" on public.%I for all to authenticated
      using (private.has_salon_role(salon_id, '{owner,manager}')) with check (private.has_salon_role(salon_id, '{owner,manager}'))$p$, t);
  end loop;
end $$;

-- Bookings, queues, slots and payments have no write policies: the booking engine's functions are the only way in.
create policy "customer, salon desk, own barber or admin" on public.bookings for select to authenticated
  using (customer_id = (select auth.uid()) or private.has_salon_role(salon_id, '{owner,manager,receptionist}')
         or private.is_own_barber(barber_id) or (select private.is_super_admin()));
create policy "follows the booking" on public.booking_items     for select to authenticated using (private.can_view_booking(booking_id));
create policy "follows the booking" on public.queue_tickets     for select to authenticated using (private.can_view_booking(booking_id));
create policy "follows the booking" on public.appointment_slots for select to authenticated using (private.can_view_booking(booking_id));
create policy "salon staff or admin" on public.queues for select to authenticated
  using (private.is_salon_member(salon_id) or (select private.is_super_admin()));
create policy "salon desk or admin" on public.queue_events for select to authenticated
  using (private.has_salon_role(salon_id, '{owner,manager,receptionist}') or (select private.is_super_admin()));
create policy "customer, salon managers or admin" on public.payments for select to authenticated
  using (private.has_salon_role(salon_id, '{owner,manager}') or (select private.is_super_admin())
         or exists (select 1 from public.bookings b where b.id = booking_id and b.customer_id = (select auth.uid())));

create policy "published, own, or as admin" on public.reviews for select
  using ((status = 'published' and private.salon_is_public(salon_id)) or customer_id = (select auth.uid()) or (select private.is_super_admin()));
create policy "own" on public.favorites for all to authenticated
  using (profile_id = (select auth.uid())) with check (profile_id = (select auth.uid()) and private.salon_is_public(salon_id));
create policy "read own" on public.notifications for select to authenticated using (profile_id = (select auth.uid()));
create policy "mark own read" on public.notifications for update to authenticated
  using (profile_id = (select auth.uid())) with check (profile_id = (select auth.uid()));
create policy "owner or admin" on public.salon_subscriptions for select to authenticated
  using (private.has_salon_role(salon_id, '{owner}') or (select private.is_super_admin()));
create policy "own or admin" on public.complaints for select to authenticated
  using (customer_id = (select auth.uid()) or (select private.is_super_admin()));
create policy "owner or admin" on public.audit_logs for select to authenticated
  using ((select private.is_super_admin()) or private.has_salon_role(salon_id, '{owner}'));
