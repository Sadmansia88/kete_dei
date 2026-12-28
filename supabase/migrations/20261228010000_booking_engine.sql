-- Kete Dei · Phase 2 · booking engine
-- 1. Hours may run past midnight: a closing time earlier than the opening time means the next day.
--    A booking always belongs to the business date the shop opened on.

-- Minutes from one wall-clock time forward to another, wrapping at midnight.
create function private.clock_gap(a time, b time) returns integer
language sql immutable set search_path = '' as $$
  select mod((extract(epoch from b) - extract(epoch from a))::int / 60 + 1440, 1440);
$$;
grant execute on function private.clock_gap(time, time) to authenticated;

alter table public.business_hours drop constraint business_hours_check;
alter table public.business_hours add constraint business_hours_check
  check (is_closed or (opens_at is not null and closes_at is not null and closes_at <> opens_at));

alter table public.barber_shifts drop constraint barber_shifts_check, drop constraint barber_shifts_check1, drop constraint barber_shifts_check2;
alter table public.barber_shifts
  add constraint barber_shifts_hours_check check (ends_at <> starts_at),
  add constraint barber_shifts_break_check check (
    (break_start is null and break_end is null) or
    (break_start is not null and break_end is not null
     and private.clock_gap(starts_at, break_start) < private.clock_gap(starts_at, break_end)
     and private.clock_gap(starts_at, break_end) <= private.clock_gap(starts_at, ends_at)));

create table public.barber_time_off (
  id         uuid primary key default gen_random_uuid(),
  salon_id   uuid not null,
  barber_id  uuid not null,
  off_on     date not null,
  unique (barber_id, off_on),
  foreign key (salon_id, barber_id) references public.barbers (salon_id, id) on delete cascade
);
create index barber_time_off_salon_idx on public.barber_time_off (salon_id, off_on);

-- 2. One customer may hold several bookings (for a family, say). The key stops a double tap from booking twice.
drop index public.bookings_one_active_idx;
alter table public.bookings
  add column idempotency_key uuid,
  add column started_at timestamptz,
  add column finished_at timestamptz,
  add constraint bookings_idempotency_key unique (customer_id, idempotency_key);
-- The API needs a unique key matching the foreign key to know that a booking has at most one of each.
alter table public.appointment_slots add constraint appointment_slots_booking_key unique (salon_id, booking_id);
alter table public.queue_tickets add constraint queue_tickets_booking_key unique (salon_id, booking_id);
create unique index bookings_one_in_chair_idx on public.bookings (barber_id) where status = 'in_service';

alter table public.salons add column cover_path text check (cover_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|webp)$');
grant update (cover_path) on public.salons to authenticated;

-- 3. When is a salon, and a barber, working?
create function private.day_window(p_date date, p_from time, p_to time, p_tz text) returns tstzrange
language sql stable set search_path = '' as $$
  select tstzrange((p_date + p_from) at time zone p_tz,
                   (p_date + p_to + case when p_to <= p_from then interval '1 day' else interval '0' end) at time zone p_tz, '[)');
$$;

create function private.salon_window(p_salon uuid, p_date date) returns tstzrange
language sql stable security definer set search_path = '' as $$
  select private.day_window(p_date, h.opens_at, h.closes_at, s.timezone)
  from public.salons s join public.business_hours h on h.salon_id = s.id and h.weekday = extract(dow from p_date)
  where s.id = p_salon and not h.is_closed
    and not exists (select 1 from public.salon_closures c where c.salon_id = p_salon and c.closed_on = p_date);
$$;

-- At 01:00 a shop that closes at 02:00 is still on yesterday's business date.
create function private.business_date(p_salon uuid) returns date
language sql stable security definer set search_path = '' as $$
  select case when upper(private.salon_window(p_salon, d - 1)) > now() then d - 1 else d end
  from (select (now() at time zone timezone)::date as d from public.salons where id = p_salon) t;
$$;

-- A barber with no saved shifts works whenever the salon is open.
create function private.barber_window(p_barber uuid, p_date date) returns tstzrange
language plpgsql stable security definer set search_path = '' as $$
declare
  b public.barbers; s public.barber_shifts; w tstzrange; r tstzrange; tz text;
begin
  select * into b from public.barbers where id = p_barber and is_active and archived_at is null;
  if not found then return null; end if;
  w := private.salon_window(b.salon_id, p_date);
  if w is null or exists (select 1 from public.barber_time_off where barber_id = p_barber and off_on = p_date) then return null; end if;
  if not exists (select 1 from public.barber_shifts where barber_id = p_barber) then return w; end if;
  select * into s from public.barber_shifts where barber_id = p_barber and weekday = extract(dow from p_date);
  if not found then return null; end if;
  select timezone into tz from public.salons where id = b.salon_id;
  r := private.day_window(p_date, s.starts_at, s.ends_at, tz);
  if not r && w then r := private.day_window(p_date + 1, s.starts_at, s.ends_at, tz); end if; -- a shift that starts after midnight
  r := r * w;
  return case when isempty(r) then null else r end;
end $$;

create function private.barber_break(p_barber uuid, p_date date) returns tstzrange
language plpgsql stable security definer set search_path = '' as $$
declare s public.barber_shifts; w tstzrange := private.barber_window(p_barber, p_date); tz text; t timestamptz;
begin
  select * into s from public.barber_shifts where barber_id = p_barber and weekday = extract(dow from p_date) and break_start is not null;
  if not found or w is null then return null; end if;
  select timezone into tz from public.salons where id = s.salon_id;
  -- The first time the break's clock time comes round after the shift's nominal start.
  t := (p_date + s.starts_at) at time zone tz;
  if t + make_interval(mins => private.clock_gap(s.starts_at, s.ends_at)) <= lower(w) then t := t + interval '1 day'; end if;
  return tstzrange(t + make_interval(mins => private.clock_gap(s.starts_at, s.break_start)),
                   t + make_interval(mins => private.clock_gap(s.starts_at, s.break_end)), '[)');
end $$;

-- 4. Waiting time. Walks through the barber's real day instead of multiplying people by minutes.
-- The earliest moment at or after p_from with p_minutes free of breaks and reserved appointments.
create function private.next_fit(p_barber uuid, p_date date, p_from timestamptz, p_minutes integer) returns timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare b tstzrange; t timestamptz := p_from;
begin
  for b in
    select r from (
      select tstzrange(a.starts_at, a.ends_at, '[)') as r
      from public.appointment_slots a join public.bookings k on k.id = a.booking_id
      where a.barber_id = p_barber and a.is_active and a.ends_at > p_from and k.status <> 'in_service'
      union all select private.barber_break(p_barber, p_date)
    ) x where r is not null and upper(r) > p_from order by lower(r)
  loop
    exit when t + make_interval(mins => p_minutes) <= lower(b);
    t := greatest(t, upper(b));
  end loop;
  return t;
end $$;

-- One row per waiting serial with its expected start, then a last row (ticket_id null) with when the queue runs out.
create function private.queue_plan(p_barber uuid, p_date date)
returns table (ticket_id uuid, serial_number integer, ahead integer, starts_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  k record;
  t timestamptz := greatest(now(), lower(private.barber_window(p_barber, p_date)));
  n integer := 0;
begin
  if t is null then return; end if;
  select b.started_at + make_interval(mins => b.duration_minutes) as due into k
  from public.bookings b where b.barber_id = p_barber and b.status = 'in_service';
  if found then
    t := greatest(t, k.due, now() + interval '5 minutes'); -- running over: assume it finishes soon
    n := 1;
  end if;
  for k in
    select q.id, q.serial_number as serial, b.duration_minutes as mins
    from public.queue_tickets q
    join public.queues u on u.id = q.queue_id and u.barber_id = p_barber and u.business_date = p_date
    join public.bookings b on b.id = q.booking_id
    where q.status in ('waiting', 'called') order by q.serial_number
  loop
    t := private.next_fit(p_barber, p_date, t, k.mins);
    ticket_id := k.id; serial_number := k.serial; ahead := n; starts_at := t;
    return next;
    t := t + make_interval(mins => k.mins);
    n := n + 1;
  end loop;
  ticket_id := null; serial_number := null; ahead := n; starts_at := t;
  return next;
end $$;

-- 5. What can be booked?
create function private.basket(p_salon uuid, p_services uuid[], out minutes integer, out total numeric)
language plpgsql stable security definer set search_path = '' as $$
declare n integer;
begin
  select count(*), sum(duration_minutes), sum(price_bdt) into n, minutes, total from public.services
  where salon_id = p_salon and id = any (p_services) and is_active and archived_at is null;
  if n = 0 or n > 5 or n <> cardinality(p_services) then raise exception 'service_unavailable' using errcode = 'P0001'; end if;
  if minutes > 480 then raise exception 'too_long' using errcode = 'P0001'; end if;
end $$;

-- A barber with no saved services does all of them.
create function private.eligible_barbers(p_salon uuid, p_services uuid[]) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select b.id from public.barbers b
  where b.salon_id = p_salon and b.is_active and b.archived_at is null
    and (not exists (select 1 from public.barber_services x where x.barber_id = b.id)
         or (select count(*) from public.barber_services x where x.barber_id = b.id and x.service_id = any (p_services)) = cardinality(p_services))
  order by b.id;
$$;

create function private.barber_slots(p_barber uuid, p_salon uuid, p_date date, p_minutes integer) returns setof timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare
  w tstzrange := private.barber_window(p_barber, p_date);
  today date := private.business_date(p_salon);
  v_from timestamptz;
begin
  if w is null or p_date < today or p_date > today + 30 then return; end if;
  v_from := lower(w);
  if p_date = today then
    -- Today's appointments start after the people already waiting in the live queue.
    select greatest(v_from, now() + interval '10 minutes', q.starts_at) into v_from from private.queue_plan(p_barber, p_date) q where q.ticket_id is null;
  end if;
  return query
    select s from generate_series(lower(w), upper(w) - make_interval(mins => p_minutes), interval '15 minutes') s
    where s >= v_from and private.next_fit(p_barber, p_date, s, p_minutes) = s
    -- next_fit skips an appointment that is being served right now, so check it here.
    and not exists (select 1 from public.appointment_slots a where a.barber_id = p_barber and a.is_active
                    and tstzrange(a.starts_at, a.ends_at) && tstzrange(s, s + make_interval(mins => p_minutes)));
end $$;

create function private.require_public_salon(p_salon uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.salon_is_public(p_salon) then raise exception 'not_found' using errcode = 'P0002'; end if;
end $$;

create function public.get_available_slots(p_salon_id uuid, p_service_ids uuid[], p_date date, p_barber_id uuid default null)
returns table (starts_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare m integer;
begin
  perform private.require_public_salon(p_salon_id);
  m := (private.basket(p_salon_id, p_service_ids)).minutes;
  return query
    select distinct s from private.eligible_barbers(p_salon_id, p_service_ids) b
    cross join lateral private.barber_slots(b, p_salon_id, p_date, m) s
    where p_barber_id is null or b = p_barber_id order by s;
end $$;

-- For the barber step: who can do this, and how long is each one's queue right now?
create function public.get_barber_options(p_salon_id uuid, p_service_ids uuid[])
returns table (barber_id uuid, display_name text, bio text, waiting integer, serial_starts_at timestamptz, serial_state text)
language plpgsql stable security definer set search_path = '' as $$
declare m integer; d date := private.business_date(p_salon_id);
begin
  perform private.require_public_salon(p_salon_id);
  m := (private.basket(p_salon_id, p_service_ids)).minutes;
  return query
    select b.id, b.display_name, b.bio, coalesce(p.ahead, 0), f.t,
      case when w.r is null or upper(w.r) <= now() then 'off'
           when exists (select 1 from public.queues q where q.barber_id = b.id and q.business_date = d and q.status <> 'open') then 'paused'
           when f.t + make_interval(mins => m) > upper(w.r) then 'full' else 'open' end
    from private.eligible_barbers(p_salon_id, p_service_ids) e join public.barbers b on b.id = e
    cross join lateral (select private.barber_window(b.id, d) as r) w
    left join lateral (select x.ahead, x.starts_at from private.queue_plan(b.id, d) x where x.ticket_id is null) p on true
    cross join lateral (select private.next_fit(b.id, d, p.starts_at, m) as t) f
    order by b.display_name;
end $$;

-- 6. Booking
create function private.lock_salon_day(p_salon uuid, p_date date) returns void
language sql security definer set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended(p_salon::text || p_date::text, 0));
$$;

create function public.create_booking(
  p_key uuid, p_salon_id uuid, p_service_ids uuid[], p_mode public.booking_mode,
  p_barber_id uuid default null, p_date date default null, p_starts_at timestamptz default null, p_guest_name text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles; v_salon public.salons; v_basket record; d date; v_barber uuid; v_id uuid; v_queue public.queues; v_ticket uuid;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if me.phone is null then raise exception 'phone_required' using errcode = 'P0001'; end if;
  perform private.require_public_salon(p_salon_id);
  select * into v_salon from public.salons where id = p_salon_id;
  select * into v_basket from private.basket(p_salon_id, p_service_ids);
  d := case when p_mode = 'live_serial' then private.business_date(p_salon_id) else p_date end;
  if d is null or (p_mode = 'appointment' and p_starts_at is null) then raise exception 'slot_taken' using errcode = 'P0001'; end if;

  -- Everything that changes this salon's day waits its turn here.
  perform private.lock_salon_day(p_salon_id, d);
  select id into v_id from public.bookings where customer_id = me.id and idempotency_key = p_key;
  if found then return v_id; end if;
  if (select count(*) from public.bookings where customer_id = me.id and salon_id = p_salon_id and business_date = d
      and status in ('pending', 'confirmed', 'in_service')) >= 5 then
    raise exception 'too_many_active' using errcode = 'P0001';
  end if;

  if p_mode = 'live_serial' then
    select o.barber_id into v_barber from public.get_barber_options(p_salon_id, p_service_ids) o
    where o.serial_state = 'open' and (p_barber_id is null or o.barber_id = p_barber_id)
    order by o.serial_starts_at, o.waiting, o.barber_id limit 1;
    if not found then raise exception 'serial_unavailable' using errcode = 'P0001'; end if;
  else
    select b into v_barber from private.eligible_barbers(p_salon_id, p_service_ids) b
    where (p_barber_id is null or b = p_barber_id)
      and p_starts_at in (select private.barber_slots(b, p_salon_id, d, v_basket.minutes))
    order by (select count(*) from public.bookings k where k.barber_id = b and k.business_date = d and k.status in ('pending', 'confirmed')), b limit 1;
    if not found then raise exception 'slot_taken' using errcode = 'P0001'; end if;
  end if;

  insert into public.bookings (salon_id, customer_id, barber_id, mode, status, business_date, customer_name, customer_phone,
                               total_bdt, duration_minutes, idempotency_key)
  values (p_salon_id, me.id, v_barber, p_mode,
          case when p_mode = 'appointment' and not v_salon.auto_confirm_appointments then 'pending' else 'confirmed' end::public.booking_status,
          d, coalesce(nullif(btrim(p_guest_name), ''), me.full_name), me.phone, v_basket.total, v_basket.minutes, p_key)
  returning id into v_id;
  insert into public.booking_items (salon_id, booking_id, service_id, service_name, price_bdt, duration_minutes)
  select p_salon_id, v_id, id, name, price_bdt, duration_minutes from public.services where id = any (p_service_ids);

  if p_mode = 'live_serial' then
    insert into public.queues (salon_id, barber_id, business_date) values (p_salon_id, v_barber, d) on conflict (barber_id, business_date) do nothing;
    -- The row lock is what makes each number unique; a cancelled number is never reused.
    update public.queues set last_serial = last_serial + 1 where barber_id = v_barber and business_date = d returning * into v_queue;
    insert into public.queue_tickets (salon_id, queue_id, booking_id, serial_number)
    values (p_salon_id, v_queue.id, v_id, v_queue.last_serial) returning id into v_ticket;
    insert into public.queue_events (salon_id, queue_id, ticket_id, event, actor_id) values (p_salon_id, v_queue.id, v_ticket, 'issued', me.id);
  else
    insert into public.appointment_slots (salon_id, barber_id, booking_id, starts_at, ends_at)
    values (p_salon_id, v_barber, v_id, p_starts_at, p_starts_at + make_interval(mins => v_basket.minutes));
  end if;
  return v_id;
exception when exclusion_violation then raise exception 'slot_taken' using errcode = 'P0001';
end $$;

-- Finds a booking the caller may act on and holds its salon's day still.
create function private.booking_for_update(p_booking uuid, out b public.bookings, out is_desk boolean, out is_barber boolean, out is_customer boolean)
language plpgsql security definer set search_path = '' as $$
begin
  select * into b from public.bookings where id = p_booking;
  if found then
    is_desk := private.has_salon_role(b.salon_id, '{owner,manager,receptionist}');
    is_barber := private.is_own_barber(b.barber_id);
    is_customer := b.customer_id is not distinct from auth.uid() and auth.uid() is not null;
  end if;
  if b.id is null or not (is_desk or is_barber or is_customer) then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform private.lock_salon_day(b.salon_id, b.business_date);
  select * into b from public.bookings where id = p_booking for update;
end $$;

create function private.close_ticket(p_booking uuid, p_status public.ticket_status, p_event text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.queue_tickets;
begin
  update public.queue_tickets set status = p_status,
    started_at = case when p_status = 'serving' then now() else started_at end,
    finished_at = case when p_status in ('completed', 'skipped', 'cancelled') then now() else finished_at end
  where booking_id = p_booking returning * into t;
  if found then
    insert into public.queue_events (salon_id, queue_id, ticket_id, event, actor_id) values (t.salon_id, t.queue_id, t.id, p_event, auth.uid());
  end if;
end $$;

create function public.cancel_booking(p_booking_id uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare k record;
begin
  select * into k from private.booking_for_update(p_booking_id);
  if not (k.is_desk or k.is_customer) then raise exception 'not_authorized' using errcode = '42501'; end if;
  if (k.b).status not in ('pending', 'confirmed')
     or (not k.is_desk and exists (select 1 from public.appointment_slots where booking_id = p_booking_id and starts_at <= now())) then
    raise exception 'booking_locked' using errcode = 'P0001';
  end if;
  update public.bookings set status = 'cancelled', cancel_reason = nullif(btrim(p_reason), ''), finished_at = now() where id = p_booking_id;
  update public.appointment_slots set is_active = false where booking_id = p_booking_id;
  perform private.close_ticket(p_booking_id, 'cancelled', 'cancelled');
end $$;

create function public.reschedule_booking(p_booking_id uuid, p_date date, p_starts_at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare k record;
begin
  select * into k from private.booking_for_update(p_booking_id);
  if not (k.is_desk or k.is_customer) then raise exception 'not_authorized' using errcode = '42501'; end if;
  if (k.b).mode <> 'appointment' or (k.b).status not in ('pending', 'confirmed')
     or (not k.is_desk and exists (select 1 from public.appointment_slots where booking_id = p_booking_id and starts_at <= now())) then
    raise exception 'booking_locked' using errcode = 'P0001';
  end if;
  if p_date <> (k.b).business_date then perform private.lock_salon_day((k.b).salon_id, p_date); end if;
  -- Let go of the old time first, so it does not block a small shift. If the new time fails, all of this is undone.
  update public.appointment_slots set is_active = false where booking_id = p_booking_id;
  if not exists (select 1 from private.barber_slots((k.b).barber_id, (k.b).salon_id, p_date, (k.b).duration_minutes) s where s = p_starts_at) then
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;
  update public.appointment_slots set starts_at = p_starts_at, is_active = true,
    ends_at = p_starts_at + make_interval(mins => (k.b).duration_minutes) where booking_id = p_booking_id;
  update public.bookings set business_date = p_date,
    status = case when k.is_desk or (select auto_confirm_appointments from public.salons where id = (k.b).salon_id) then 'confirmed' else 'pending' end::public.booking_status
  where id = p_booking_id;
exception when exclusion_violation then raise exception 'slot_taken' using errcode = 'P0001';
end $$;

create function public.set_booking_status(p_booking_id uuid, p_status public.booking_status) returns void
language plpgsql security definer set search_path = '' as $$
declare k record;
begin
  select * into k from private.booking_for_update(p_booking_id);
  if not (k.is_desk or k.is_barber) then raise exception 'not_authorized' using errcode = '42501'; end if;
  if ((k.b).status, p_status) not in (('pending', 'confirmed'), ('confirmed', 'in_service'), ('confirmed', 'no_show'), ('in_service', 'completed'))
     or (p_status = 'confirmed' and not k.is_desk)
     or (p_status = 'in_service' and (k.b).business_date <> private.business_date((k.b).salon_id))
     or (p_status = 'no_show' and (k.b).business_date > private.business_date((k.b).salon_id)) then
    raise exception 'invalid_transition' using errcode = 'P0001';
  end if;
  update public.bookings set status = p_status,
    started_at = case when p_status = 'in_service' then now() else started_at end,
    finished_at = case when p_status in ('completed', 'no_show') then now() else finished_at end
  where id = p_booking_id;
  if p_status in ('completed', 'no_show') then update public.appointment_slots set is_active = false where booking_id = p_booking_id; end if;
  case p_status
    when 'in_service' then perform private.close_ticket(p_booking_id, 'serving', 'started');
    when 'completed'  then perform private.close_ticket(p_booking_id, 'completed', 'completed');
    when 'no_show'    then perform private.close_ticket(p_booking_id, 'skipped', 'skipped');
    else null;
  end case;
exception when unique_violation then raise exception 'chair_busy' using errcode = 'P0001';
end $$;

create function public.set_queue_paused(p_barber_id uuid, p_paused boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare s uuid; d date; q public.queues; v public.queue_status := case when p_paused then 'paused' else 'open' end;
begin
  select salon_id into s from public.barbers where id = p_barber_id;
  if s is null or not (private.has_salon_role(s, '{owner,manager,receptionist}') or private.is_own_barber(p_barber_id)) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  d := private.business_date(s);
  perform private.lock_salon_day(s, d);
  insert into public.queues (salon_id, barber_id, business_date) values (s, p_barber_id, d) on conflict (barber_id, business_date) do nothing;
  update public.queues set status = v where barber_id = p_barber_id and business_date = d and status <> v returning * into q;
  if found then
    insert into public.queue_events (salon_id, queue_id, event, actor_id) values (s, q.id, case when p_paused then 'paused' else 'resumed' end, auth.uid());
  end if;
end $$;

-- What the customer's ticket shows: number, who is being served, people ahead and the expected start.
create function public.get_ticket(p_booking_id uuid)
returns table (serial_number integer, status public.ticket_status, now_serving integer, ahead integer, expected_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.can_view_booking(p_booking_id) then return; end if;
  return query
    select t.serial_number, t.status,
      (select max(x.serial_number) from public.queue_tickets x where x.queue_id = t.queue_id and x.status = 'serving'),
      p.ahead, p.starts_at
    from public.queue_tickets t join public.queues q on q.id = t.queue_id
    left join lateral (select * from private.queue_plan(q.barber_id, q.business_date) y where y.ticket_id = t.id) p on true
    where t.booking_id = p_booking_id;
end $$;

create function public.salon_business_date(p_salon_id uuid) returns date
language sql stable security definer set search_path = '' as $$ select private.business_date(p_salon_id); $$;

-- 7. Finding a salon. Runs with the caller's rights, so only visible salons can match.
create view public.salon_cards with (security_invoker = true) as
  select s.id, s.slug, s.name, s.name_bn, s.description, s.audience, s.area, s.cover_path, s.district_id, s.latitude, s.longitude, s.created_at,
    d.name as district_name, d.name_bn as district_name_bn,
    (select min(v.price_bdt) from public.services v where v.salon_id = s.id and v.is_active and v.archived_at is null) as min_price,
    coalesce(private.salon_window(s.id, private.business_date(s.id)) @> now(), false) as is_open
  from public.salons s join public.districts d on d.id = s.district_id where s.status = 'approved';

create type public.salon_card as (
  id uuid, slug text, name text, name_bn text, description text, audience public.salon_audience, area text, cover_path text,
  district_name text, district_name_bn text, min_price numeric, is_open boolean, distance_km double precision);

create function public.search_salons(
  p_query text default null, p_district_id smallint default null, p_audience public.salon_audience default null,
  p_open_now boolean default false, p_lat double precision default null, p_lng double precision default null, p_offset integer default 0
) returns setof public.salon_card
language sql stable security invoker set search_path = '' as $$
  with q as (select nullif(lower(btrim(p_query)), '') as term),
  found as (
    select c.*, case when c.latitude is not null and p_lat is not null and p_lng is not null then 2 * 6371 * asin(sqrt(least(1, power(sin(radians(c.latitude - p_lat) / 2), 2)
      + cos(radians(p_lat)) * cos(radians(c.latitude)) * power(sin(radians(c.longitude - p_lng) / 2), 2)))) end as km
    from public.salon_cards c cross join q
    where (p_district_id is null or c.district_id = p_district_id)
      -- A salon that serves everyone also serves men and women.
      and (p_audience is null or c.audience = p_audience or (p_audience <> 'unisex' and c.audience = 'unisex'))
      and (q.term is null or strpos(lower(concat_ws(' ', c.name, c.name_bn, c.area, c.district_name, c.district_name_bn)), q.term) > 0
           or exists (select 1 from public.services v where v.salon_id = c.id and v.is_active and v.archived_at is null
                      and strpos(lower(concat_ws(' ', v.name, v.name_bn)), q.term) > 0))
  )
  select f.id, f.slug, f.name, f.name_bn, f.description, f.audience, f.area, f.cover_path, f.district_name, f.district_name_bn, f.min_price, f.is_open, f.km
  from found f where not p_open_now or f.is_open
  order by f.km nulls last, f.is_open desc, f.created_at desc, f.id
  limit 21 offset greatest(p_offset, 0); -- one extra row tells the caller there is another page
$$;

create function public.salons_by_id(p_ids uuid[]) returns setof public.salon_card
language sql stable security invoker set search_path = '' as $$
  select c.id, c.slug, c.name, c.name_bn, c.description, c.audience, c.area, c.cover_path, c.district_name, c.district_name_bn, c.min_price, c.is_open, null::double precision
  from public.salon_cards c where c.id = any (p_ids) order by array_position(p_ids, c.id) limit 100;
$$;

-- 8. Barbers, holidays
create function public.save_barber(
  p_salon_id uuid, p_barber_id uuid, p_display_name text, p_bio text, p_profile_id uuid, p_service_ids uuid[], p_shifts jsonb
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid := p_barber_id;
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
  return v_id;
end $$;

-- A day or a barber cannot disappear while customers are booked on it.
create function private.protect_bookings() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_salon uuid := new.salon_id; v_barber uuid; v_date date;
begin
  if tg_table_name = 'barbers' then
    if not (old.is_active and old.archived_at is null) or (new.is_active and new.archived_at is null) then return new; end if;
    v_barber := new.id;
  elsif tg_table_name = 'salon_closures' then v_date := new.closed_on;
  else v_barber := new.barber_id; v_date := new.off_on;
  end if;
  if v_date is not null then perform private.lock_salon_day(v_salon, v_date); end if;
  if exists (select 1 from public.bookings where salon_id = v_salon and status in ('pending', 'confirmed', 'in_service')
             and (v_barber is null or barber_id = v_barber)
             and case when v_date is null then business_date >= private.business_date(v_salon) else business_date = v_date end) then
    raise exception 'has_bookings' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger protect_bookings before update of is_active, archived_at on public.barbers for each row execute function private.protect_bookings();
create trigger protect_bookings before insert on public.salon_closures for each row execute function private.protect_bookings();
create trigger protect_bookings before insert on public.barber_time_off for each row execute function private.protect_bookings();

-- 9. Access
alter table public.barber_time_off enable row level security;
revoke all on public.salon_cards from anon, authenticated;
grant select on public.salon_cards, public.barber_time_off to anon, authenticated;
grant insert (salon_id, barber_id, off_on), delete on public.barber_time_off to authenticated;
create policy "read public or own salon" on public.barber_time_off for select
  using (private.salon_is_public(salon_id) or private.is_salon_member(salon_id) or (select private.is_super_admin()));
create policy "managers write" on public.barber_time_off for all to authenticated
  using (private.has_salon_role(salon_id, '{owner,manager}')) with check (private.has_salon_role(salon_id, '{owner,manager}'));

revoke execute on all functions in schema private from public;
revoke execute on function
  public.create_booking(uuid, uuid, uuid[], public.booking_mode, uuid, date, timestamptz, text), public.cancel_booking(uuid, text),
  public.reschedule_booking(uuid, date, timestamptz), public.set_booking_status(uuid, public.booking_status), public.set_queue_paused(uuid, boolean),
  public.get_ticket(uuid), public.save_barber(uuid, uuid, text, text, uuid, uuid[], jsonb), public.get_available_slots(uuid, uuid[], date, uuid),
  public.get_barber_options(uuid, uuid[]), public.salon_business_date(uuid),
  public.salons_by_id(uuid[]), public.search_salons(text, smallint, public.salon_audience, boolean, double precision, double precision, integer) from public, anon, authenticated;
grant execute on function
  public.create_booking(uuid, uuid, uuid[], public.booking_mode, uuid, date, timestamptz, text), public.cancel_booking(uuid, text),
  public.reschedule_booking(uuid, date, timestamptz), public.set_booking_status(uuid, public.booking_status), public.set_queue_paused(uuid, boolean),
  public.get_ticket(uuid), public.save_barber(uuid, uuid, text, text, uuid, uuid[], jsonb) to authenticated;
grant execute on function
  public.get_available_slots(uuid, uuid[], date, uuid), public.get_barber_options(uuid, uuid[]), public.salon_business_date(uuid),
  public.salons_by_id(uuid[]), public.search_salons(text, smallint, public.salon_audience, boolean, double precision, double precision, integer) to anon, authenticated;
grant execute on function private.salon_window(uuid, date), private.business_date(uuid) to anon, authenticated;

-- 10. Cover photos. Anyone can view them; only a salon's owner or manager can add or remove its files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('salon-photos', 'salon-photos', true, 4194304, array['image/jpeg', 'image/webp']);
create policy "salon managers add photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'salon-photos' and private.has_salon_role(((storage.foldername(name))[1])::uuid, '{owner,manager}'));
create policy "salon managers see their files" on storage.objects for select to authenticated
  using (bucket_id = 'salon-photos' and private.has_salon_role(((storage.foldername(name))[1])::uuid, '{owner,manager}'));
create policy "salon managers remove photos" on storage.objects for delete to authenticated
  using (bucket_id = 'salon-photos' and private.has_salon_role(((storage.foldername(name))[1])::uuid, '{owner,manager}'));
