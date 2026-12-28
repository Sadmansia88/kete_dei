-- Kete Dei · Phase 3 · live queue: calling, walk-ins, live updates, notifications
alter type public.booking_status add value 'unrecorded'; -- the day ended before staff said what happened

alter table public.queue_events drop constraint queue_events_event_check;
alter table public.queue_events add constraint queue_events_event_check check (event in
  ('opened','paused','resumed','closed','issued','called','recalled','started','completed','skipped','returned','cancelled'));

alter table public.queue_tickets add column near_notified_at timestamptz;
create unique index queue_tickets_one_called_idx on public.queue_tickets (queue_id) where status = 'called';
alter table public.bookings add column reminded_at timestamptz;
create unique index bookings_walk_in_key_idx on public.bookings (salon_id, idempotency_key) where customer_id is null and idempotency_key is not null;
alter table public.notifications add column pushed_at timestamptz;
create index notifications_unpushed_idx on public.notifications (created_at) where pushed_at is null;
create index notifications_unread_idx on public.notifications (profile_id) where read_at is null;

-- 1. Live updates. The message says only "something changed": the screen then asks again with its own rights.
create function private.announce(p_topic text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- One message per topic per transaction, however many rows changed.
  if coalesce(current_setting('ketedei.announced', true), '') like '%|' || p_topic || '|%' then return; end if;
  perform set_config('ketedei.announced', coalesce(current_setting('ketedei.announced', true), '') || '|' || p_topic || '|', true);
  perform realtime.send('{}'::jsonb, 'changed', p_topic, true);
end $$;

create function private.announce_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(coalesce(new, old));
begin
  perform private.announce(case when tg_table_name = 'notifications' then 'user:' || (r ->> 'profile_id') else 'salon:' || (r ->> 'salon_id') end);
  return null;
end $$;
create trigger announce_change after insert or update on public.bookings          for each row execute function private.announce_change();
create trigger announce_change after insert or update on public.queue_tickets     for each row execute function private.announce_change();
create trigger announce_change after update           on public.queues            for each row execute function private.announce_change();
create trigger announce_change after insert or update on public.appointment_slots for each row execute function private.announce_change();
create trigger announce_change after insert           on public.notifications     for each row execute function private.announce_change();

-- Staff hear their salon, customers hear a salon while they hold a booking there, and everyone hears their own notices.
create function private.may_listen(p_topic text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_salon uuid;
begin
  if p_topic = 'user:' || auth.uid()::text then return true; end if;
  if p_topic !~ '^salon:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then return false; end if;
  v_salon := substr(p_topic, 7)::uuid;
  return private.is_salon_member(v_salon) or exists (
    select 1 from public.bookings where salon_id = v_salon and customer_id = auth.uid() and status in ('pending', 'confirmed', 'in_service'));
end $$;
-- Listening only: with no insert policy, nobody can send a message from a browser.
create policy "listen to own salon and own notices" on realtime.messages for select to authenticated
  using (extension = 'broadcast' and private.may_listen(realtime.topic()));

-- 2. Notifications
create function private.notify(p_profile uuid, p_booking public.bookings, p_kind text, p_extra jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (profile_id, salon_id, kind, data)
  select p_profile, s.id, p_kind, jsonb_strip_nulls(jsonb_build_object(
    'booking_id', p_booking.id, 'salon_name', s.name, 'salon_name_bn', s.name_bn, 'customer_name', p_booking.customer_name,
    'date', p_booking.business_date, 'reason', p_booking.cancel_reason,
    'serial', (select serial_number from public.queue_tickets where booking_id = p_booking.id),
    'starts_at', (select starts_at from public.appointment_slots where booking_id = p_booking.id)) || p_extra)
  from public.salons s where s.id = p_booking.salon_id and p_profile is not null;
$$;

-- Owners, managers, receptionists and the barber concerned, except whoever caused it.
create function private.notify_salon(p_booking public.bookings, p_kind text) returns void
language sql security definer set search_path = '' as $$
  select private.notify(m.profile_id, p_booking, p_kind) from public.salon_members m
  where m.salon_id = p_booking.salon_id and m.profile_id is distinct from auth.uid()
    and (m.role <> 'barber' or exists (select 1 from public.barbers b where b.id = p_booking.barber_id and b.profile_id = m.profile_id));
$$;

create function private.on_booking_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'pending' and new.status = 'confirmed' and auth.uid() is distinct from new.customer_id then
    perform private.notify(new.customer_id, new, 'booking_confirmed');
  elsif new.status = 'cancelled' and auth.uid() is not distinct from new.customer_id then
    perform private.notify_salon(new, 'customer_cancelled');
  elsif new.status = 'cancelled' then
    perform private.notify(new.customer_id, new, 'booking_cancelled');
  end if;
  return null;
end $$;
create trigger notify_status after update of status on public.bookings
  for each row when (old.status is distinct from new.status) execute function private.on_booking_status();

create function private.on_slot_moved() returns trigger
language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  select * into b from public.bookings where id = new.booking_id;
  if auth.uid() is not distinct from b.customer_id then perform private.notify_salon(b, 'customer_moved');
  else perform private.notify(b.customer_id, b, 'booking_moved'); end if;
  return null;
end $$;
create trigger notify_moved after update of starts_at on public.appointment_slots
  for each row when (old.starts_at is distinct from new.starts_at) execute function private.on_slot_moved();

-- New bookings are announced once their ticket or time exists, so the notice can name it.
create function private.on_booked() returns trigger
language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  select * into b from public.bookings where id = new.booking_id;
  if b.source = 'online' then perform private.notify_salon(b, 'booking_new'); end if;
  return null;
end $$;
create trigger notify_booked after insert on public.queue_tickets     for each row execute function private.on_booked();
create trigger notify_booked after insert on public.appointment_slots for each row execute function private.on_booked();

-- Tells each waiting customer once, when two or fewer people are ahead.
create function private.notify_near(p_queue uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare q public.queues; r record; b public.bookings;
begin
  select * into q from public.queues where id = p_queue;
  if q.business_date <> private.business_date(q.salon_id) then return; end if;
  for r in select p.ticket_id, p.ahead, p.starts_at from private.queue_plan(q.barber_id, q.business_date) p
           join public.queue_tickets t on t.id = p.ticket_id
           where p.ahead <= 2 and t.status = 'waiting' and t.near_notified_at is null
  loop
    update public.queue_tickets set near_notified_at = now() where id = r.ticket_id;
    select k.* into b from public.bookings k join public.queue_tickets t on t.booking_id = k.id where t.id = r.ticket_id;
    perform private.notify(b.customer_id, b, 'turn_near', jsonb_build_object('ahead', r.ahead, 'expected_at', r.starts_at));
  end loop;
end $$;

create function private.on_ticket() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    -- Someone who joins a short queue already knows it is short.
    if (select count(*) from public.queue_tickets where queue_id = new.queue_id and status in ('waiting', 'called', 'serving')) <= 3 then
      update public.queue_tickets set near_notified_at = now() where id = new.id;
    end if;
  else
    perform private.notify_near(new.queue_id);
  end if;
  return null;
end $$;
create trigger notify_near after insert on public.queue_tickets for each row execute function private.on_ticket();
create trigger notify_near_change after update of status on public.queue_tickets
  for each row when (old.status is distinct from new.status and new.status <> 'waiting') execute function private.on_ticket();

-- 3. Calling
create function private.may_run_chair(p_barber uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare s uuid;
begin
  select salon_id into s from public.barbers where id = p_barber;
  if s is null or not (private.has_salon_role(s, '{owner,manager,receptionist}') or private.is_own_barber(p_barber)) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return s;
end $$;

-- Calls the next waiting serial, or calls the same person again if they have not come yet.
create function public.call_next(p_barber_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s uuid := private.may_run_chair(p_barber_id); d date := private.business_date(s); t public.queue_tickets; b public.bookings; v_again boolean;
begin
  perform private.lock_salon_day(s, d);
  select x.* into t from public.queue_tickets x join public.queues q on q.id = x.queue_id
  where q.barber_id = p_barber_id and q.business_date = d and x.status in ('called', 'waiting')
  order by (x.status = 'called') desc, x.serial_number limit 1 for update of x;
  if not found then raise exception 'queue_empty' using errcode = 'P0001'; end if;
  v_again := t.status = 'called';
  if v_again and t.called_at > now() - interval '15 seconds' then return t.booking_id; end if; -- a double tap
  update public.queue_tickets set status = 'called', called_at = now(), near_notified_at = coalesce(near_notified_at, now()) where id = t.id;
  insert into public.queue_events (salon_id, queue_id, ticket_id, event, actor_id)
  values (s, t.queue_id, t.id, case when v_again then 'recalled' else 'called' end, auth.uid());
  select * into b from public.bookings where id = t.booking_id;
  perform private.notify(b.customer_id, b, 'turn_called', jsonb_build_object('barber', (select display_name from public.barbers where id = p_barber_id)));
  return t.booking_id;
end $$;

create or replace function public.set_booking_status(p_booking_id uuid, p_status public.booking_status) returns void
language plpgsql security definer set search_path = '' as $$
declare k record; v_today date; v_from public.booking_status;
begin
  select * into k from private.booking_for_update(p_booking_id);
  if not (k.is_desk or k.is_barber) then raise exception 'not_authorized' using errcode = '42501'; end if;
  v_from := (k.b).status;
  v_today := private.business_date((k.b).salon_id);
  if (v_from, p_status) not in (('pending', 'confirmed'), ('confirmed', 'in_service'), ('confirmed', 'no_show'), ('in_service', 'completed'),
                                ('no_show', 'confirmed'), ('unrecorded', 'completed'), ('unrecorded', 'no_show'))
     or (v_from = 'pending' and not k.is_desk)
     or (v_from = 'no_show' and ((k.b).mode <> 'live_serial' or (k.b).business_date <> v_today))
     or (p_status = 'in_service' and (k.b).business_date <> v_today)
     or (p_status = 'no_show' and (k.b).business_date > v_today) then
    raise exception 'invalid_transition' using errcode = 'P0001';
  end if;
  update public.bookings set status = p_status,
    started_at = case when p_status = 'in_service' then now() else started_at end,
    -- When a past day is settled later, the real finishing time is not known.
    finished_at = case when v_from = 'unrecorded' or p_status = 'confirmed' then null when p_status in ('completed', 'no_show') then now() else finished_at end
  where id = p_booking_id;
  if p_status in ('completed', 'no_show') then update public.appointment_slots set is_active = false where booking_id = p_booking_id; end if;
  if v_from = 'no_show' then
    perform private.close_ticket(p_booking_id, 'waiting', 'returned');
  else
    case p_status
      when 'in_service' then perform private.close_ticket(p_booking_id, 'serving', 'started');
      when 'completed'  then perform private.close_ticket(p_booking_id, 'completed', 'completed');
      when 'no_show'    then perform private.close_ticket(p_booking_id, 'skipped', 'skipped');
      else null;
    end case;
  end if;
exception when unique_violation then raise exception 'chair_busy' using errcode = 'P0001';
end $$;

-- 4. Walk-ins join the same queue as online customers. Staff may add one while online serials are paused or full.
create function public.add_walk_in(p_key uuid, p_salon_id uuid, p_service_ids uuid[], p_name text, p_phone text default null, p_barber_id uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_basket record; d date; v_barber uuid; v_id uuid; v_queue public.queues; v_ticket uuid;
begin
  if not (private.has_salon_role(p_salon_id, '{owner,manager,receptionist}') or (p_barber_id is not null and private.is_own_barber(p_barber_id))) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  select * into v_basket from private.basket(p_salon_id, p_service_ids);
  d := private.business_date(p_salon_id);
  perform private.lock_salon_day(p_salon_id, d);
  select id into v_id from public.bookings where salon_id = p_salon_id and customer_id is null and idempotency_key = p_key;
  if found then return v_id; end if;
  select e into v_barber from private.eligible_barbers(p_salon_id, p_service_ids) e
  cross join lateral (select x.starts_at from private.queue_plan(e, d) x where x.ticket_id is null) p
  where (p_barber_id is null or e = p_barber_id) and upper(private.barber_window(e, d)) > now()
  order by private.next_fit(e, d, p.starts_at, v_basket.minutes), e limit 1;
  if not found then raise exception 'serial_unavailable' using errcode = 'P0001'; end if;
  insert into public.bookings (salon_id, barber_id, mode, source, status, business_date, customer_name, customer_phone, total_bdt, duration_minutes, idempotency_key)
  values (p_salon_id, v_barber, 'live_serial', 'walk_in', 'confirmed', d, btrim(p_name), p_phone, v_basket.total, v_basket.minutes, p_key) returning id into v_id;
  insert into public.booking_items (salon_id, booking_id, service_id, service_name, price_bdt, duration_minutes)
  select p_salon_id, v_id, id, name, price_bdt, duration_minutes from public.services where id = any (p_service_ids);
  insert into public.queues (salon_id, barber_id, business_date) values (p_salon_id, v_barber, d) on conflict (barber_id, business_date) do nothing;
  update public.queues set last_serial = last_serial + 1 where barber_id = v_barber and business_date = d returning * into v_queue;
  insert into public.queue_tickets (salon_id, queue_id, booking_id, serial_number) values (p_salon_id, v_queue.id, v_id, v_queue.last_serial) returning id into v_ticket;
  insert into public.queue_events (salon_id, queue_id, ticket_id, event, actor_id) values (p_salon_id, v_queue.id, v_ticket, 'issued', auth.uid());
  return v_id;
end $$;

-- 5. Changing hours must not quietly strand people who already have an appointment.
create function private.stranded(p_salon uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.appointment_slots a join public.bookings b on b.id = a.booking_id
  where a.salon_id = p_salon and private.is_salon_member(p_salon) and a.is_active and a.starts_at > now() and b.status in ('pending', 'confirmed')
    and not coalesce(private.barber_window(a.barber_id, b.business_date) @> tstzrange(a.starts_at, a.ends_at, '[)'), false);
$$;
create function private.check_stranded(p_salon uuid, p_before integer, p_force boolean) returns void
language plpgsql stable security definer set search_path = '' as $$
declare n integer := private.stranded(p_salon) - p_before;
begin
  if n > 0 and not p_force then raise exception 'would_strand' using errcode = 'P0001', detail = n::text; end if;
end $$;

drop function public.set_business_hours(uuid, jsonb);
create function public.set_business_hours(p_salon_id uuid, p_hours jsonb, p_force boolean default false) returns void
language plpgsql security invoker set search_path = '' as $$
declare v_before integer := private.stranded(p_salon_id);
begin
  if (select count(distinct (h ->> 'weekday')::int) from jsonb_array_elements(p_hours) h) <> 7 then
    raise exception 'seven_days_required' using errcode = 'P0001';
  end if;
  insert into public.business_hours (salon_id, weekday, is_closed, opens_at, closes_at)
  select p_salon_id, h.weekday, h.is_closed, h.opens_at, h.closes_at
  from jsonb_to_recordset(p_hours) as h(weekday smallint, is_closed boolean, opens_at time, closes_at time)
  on conflict (salon_id, weekday) do update
    set is_closed = excluded.is_closed, opens_at = excluded.opens_at, closes_at = excluded.closes_at;
  perform private.check_stranded(p_salon_id, v_before, p_force);
end $$;

drop function public.save_barber(uuid, uuid, text, text, uuid, uuid[], jsonb);
create function public.save_barber(
  p_salon_id uuid, p_barber_id uuid, p_display_name text, p_bio text, p_profile_id uuid, p_service_ids uuid[], p_shifts jsonb, p_force boolean default false
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid := p_barber_id; v_before integer := private.stranded(p_salon_id);
begin
  if p_profile_id is not null and not exists (select 1 from public.salon_members where salon_id = p_salon_id and profile_id = p_profile_id) then
    raise exception 'not_a_member' using errcode = 'P0001';
  end if;
  if v_id is null then
    insert into public.barbers (salon_id, profile_id, display_name, bio) values (p_salon_id, p_profile_id, btrim(p_display_name), p_bio) returning id into v_id;
  else
    update public.barbers set display_name = btrim(p_display_name), bio = p_bio, profile_id = p_profile_id
    where id = v_id and salon_id = p_salon_id and archived_at is null;
    if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
    delete from public.barber_services where barber_id = v_id;
    delete from public.barber_shifts where barber_id = v_id;
  end if;
  insert into public.barber_services (salon_id, barber_id, service_id) select p_salon_id, v_id, s from unnest(p_service_ids) s;
  insert into public.barber_shifts (salon_id, barber_id, weekday, starts_at, ends_at, break_start, break_end)
  select p_salon_id, v_id, x.weekday, x.starts_at, x.ends_at, x.break_start, x.break_end
  from jsonb_to_recordset(coalesce(p_shifts, '[]')) as x(weekday smallint, starts_at time, ends_at time, break_start time, break_end time);
  perform private.check_stranded(p_salon_id, v_before, p_force);
  return v_id;
end $$;

-- 6. Work that runs on a clock
create table private.settings (key text primary key, value text not null);

create function private.send_reminders() returns integer
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; n integer := 0;
begin
  for b in
    select k.* from public.bookings k join public.appointment_slots a on a.booking_id = k.id
    where k.status = 'confirmed' and k.reminded_at is null and k.customer_id is not null and a.is_active
      and a.starts_at > now() and a.starts_at <= now() + interval '60 minutes'
      and k.created_at < now() - interval '30 minutes' -- they have only just booked it
    for update of k skip locked
  loop
    update public.bookings set reminded_at = now() where id = b.id;
    perform private.notify(b.customer_id, b, 'appointment_soon');
    n := n + 1;
  end loop;
  return n;
end $$;

-- Closes days that are over without inventing what happened: staff can still record it later.
create function private.close_past_days() returns integer
language plpgsql security definer set search_path = '' as $$
declare b record; n integer := 0;
begin
  for b in select id, salon_id, business_date from public.bookings k
           where status in ('pending', 'confirmed', 'in_service') and business_date < private.business_date(salon_id)
           order by salon_id, business_date limit 500
  loop
    perform private.lock_salon_day(b.salon_id, b.business_date);
    update public.bookings set status = 'unrecorded' where id = b.id and status in ('pending', 'confirmed', 'in_service');
    update public.appointment_slots set is_active = false where booking_id = b.id;
    perform private.close_ticket(b.id, 'cancelled', 'closed');
    n := n + 1;
  end loop;
  return n;
end $$;

-- 7. Push to phones and computers, even with the site closed
create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  -- Only real push services: the server sends requests to this address.
  endpoint    text not null unique check (char_length(endpoint) <= 1000 and endpoint ~
    '^https://(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)/'),
  p256dh      text not null check (char_length(p256dh) between 80 and 100),
  auth        text not null check (char_length(auth) between 20 and 30),
  created_at  timestamptz not null default now()
);
create index push_subscriptions_profile_idx on public.push_subscriptions (profile_id);

-- A browser belongs to whoever signed in on it last.
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  insert into public.push_subscriptions (profile_id, endpoint, p256dh, auth) values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set profile_id = excluded.profile_id, p256dh = excluded.p256dh, auth = excluded.auth;
  delete from public.push_subscriptions where profile_id = auth.uid() and id not in
    (select id from public.push_subscriptions where profile_id = auth.uid() order by created_at desc limit 10);
end $$;

create function public.delete_push_subscription(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and (profile_id = auth.uid() or auth.role() = 'service_role');
$$;

-- Server only. Marks each notice before sending, so two workers never send the same one.
create function public.claim_pushes()
returns table (notification_id uuid, kind text, salon_id uuid, data jsonb, locale public.app_locale, endpoint text, p256dh text, auth text)
language sql security definer set search_path = '' as $$
  with claimed as (
    update public.notifications set pushed_at = now() where id in (
      select n.id from public.notifications n where n.pushed_at is null and n.created_at > now() - interval '10 minutes'
      order by n.created_at limit 100 for update skip locked)
    returning *)
  select c.id, c.kind, c.salon_id, c.data, p.locale, s.endpoint, s.p256dh, s.auth
  from claimed c join public.profiles p on p.id = c.profile_id join public.push_subscriptions s on s.profile_id = c.profile_id;
$$;

-- Server only. The first caller's key pair is kept; everyone after gets that one.
create function public.push_keys(p_public text default null, p_private text default null) returns table (public_key text, private_key text)
language plpgsql security definer set search_path = '' as $$
begin
  if p_public is not null and p_private is not null then
    insert into private.settings values ('push_keys', p_public || ' ' || p_private) on conflict do nothing;
  end if;
  return query select split_part(value, ' ', 1), split_part(value, ' ', 2) from private.settings where key = 'push_keys';
end $$;

-- 8. Access
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
revoke all on private.settings from public;
revoke execute on all functions in schema private from public;
grant execute on function private.may_listen(text), private.stranded(uuid), private.check_stranded(uuid, integer, boolean) to authenticated;
revoke execute on function
  public.call_next(uuid), public.add_walk_in(uuid, uuid, uuid[], text, text, uuid), public.set_business_hours(uuid, jsonb, boolean),
  public.save_barber(uuid, uuid, text, text, uuid, uuid[], jsonb, boolean), public.save_push_subscription(text, text, text),
  public.delete_push_subscription(text), public.claim_pushes(), public.push_keys(text, text) from public, anon, authenticated;
grant execute on function
  public.call_next(uuid), public.add_walk_in(uuid, uuid, uuid[], text, text, uuid), public.set_business_hours(uuid, jsonb, boolean),
  public.save_barber(uuid, uuid, text, text, uuid, uuid[], jsonb, boolean), public.save_push_subscription(text, text, text),
  public.delete_push_subscription(text) to authenticated;
grant execute on function public.delete_push_subscription(text), public.claim_pushes(), public.push_keys(text, text) to service_role;

-- 9. The clock. Reminders and pushes every minute, past days every half hour.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create function private.every_minute() returns void
language plpgsql security definer set search_path = '' as $$
declare v_site text := (select value from private.settings where key = 'site_url');
begin
  perform private.send_reminders();
  if v_site is not null and exists (select 1 from public.notifications where pushed_at is null and created_at > now() - interval '10 minutes') then
    perform net.http_post(url := v_site || '/api/v1/push/deliver', body := '{}'::jsonb);
  end if;
end $$;
revoke execute on function private.every_minute() from public;
select cron.schedule('ketedei-every-minute', '* * * * *', 'select private.every_minute()');
select cron.schedule('ketedei-close-past-days', '*/30 * * * *', 'select private.close_past_days()');
