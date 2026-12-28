-- Kete Dei · 2/6 · bookings, queues, appointments, payments and platform tables
create type public.booking_mode    as enum ('live_serial', 'appointment');
create type public.booking_source  as enum ('online', 'walk_in');
create type public.booking_status  as enum ('pending', 'confirmed', 'in_service', 'completed', 'cancelled', 'no_show');
create type public.queue_status    as enum ('open', 'paused', 'closed');
create type public.ticket_status   as enum ('waiting', 'called', 'serving', 'completed', 'skipped', 'cancelled');
create type public.payment_method  as enum ('cash', 'bkash', 'nagad', 'sslcommerz');
create type public.payment_status  as enum ('pending', 'paid', 'failed', 'refunded', 'cancelled');
create type public.review_status   as enum ('published', 'hidden');
create type public.complaint_status as enum ('open', 'in_progress', 'resolved', 'dismissed');
create type public.subscription_status as enum ('trialing', 'active', 'past_due', 'cancelled');

-- Live serials and appointments share this one model; queue_tickets or appointment_slots adds the mode's detail.
create table public.bookings (
  id              uuid primary key default gen_random_uuid(),
  salon_id        uuid not null references public.salons (id) on delete restrict,
  customer_id     uuid references public.profiles (id) on delete set null,
  barber_id       uuid,
  mode            public.booking_mode not null,
  source          public.booking_source not null default 'online',
  status          public.booking_status not null default 'pending',
  business_date   date not null,
  customer_name   text not null check (char_length(btrim(customer_name)) between 1 and 80),
  customer_phone  text check (customer_phone ~ '^\+8801[3-9][0-9]{8}$'),
  total_bdt       numeric(10,2) not null check (total_bdt >= 0),
  duration_minutes smallint not null check (duration_minutes between 5 and 720),
  cancel_reason   text check (char_length(cancel_reason) <= 300),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (salon_id, id),
  foreign key (salon_id, barber_id) references public.barbers (salon_id, id) on delete restrict
);
-- One active booking per customer, per salon, per day.
create unique index bookings_one_active_idx on public.bookings (customer_id, salon_id, business_date)
  where customer_id is not null and status in ('pending', 'confirmed', 'in_service');
create index bookings_salon_date_idx on public.bookings (salon_id, business_date, status);
create index bookings_customer_idx on public.bookings (customer_id, created_at desc);
create index bookings_barber_date_idx on public.bookings (barber_id, business_date);

-- Name, price and duration are copied so later price changes never rewrite history.
create table public.booking_items (
  id                uuid primary key default gen_random_uuid(),
  salon_id          uuid not null,
  booking_id        uuid not null,
  service_id        uuid not null,
  service_name      text not null,
  price_bdt         numeric(10,2) not null check (price_bdt >= 0),
  duration_minutes  smallint not null check (duration_minutes > 0),
  unique (booking_id, service_id),
  foreign key (salon_id, booking_id) references public.bookings (salon_id, id) on delete cascade,
  foreign key (salon_id, service_id) references public.services (salon_id, id) on delete restrict
);

-- One queue per barber per day. Its row is the lock that serialises serial allocation.
create table public.queues (
  id             uuid primary key default gen_random_uuid(),
  salon_id       uuid not null,
  barber_id      uuid not null,
  business_date  date not null,
  status         public.queue_status not null default 'open',
  last_serial    integer not null default 0 check (last_serial >= 0),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (barber_id, business_date),
  unique (salon_id, id),
  foreign key (salon_id, barber_id) references public.barbers (salon_id, id) on delete restrict
);
create index queues_salon_date_idx on public.queues (salon_id, business_date);

create table public.queue_tickets (
  id             uuid primary key default gen_random_uuid(),
  salon_id       uuid not null,
  queue_id       uuid not null,
  booking_id     uuid not null unique,
  serial_number  integer not null check (serial_number > 0),
  status         public.ticket_status not null default 'waiting',
  called_at      timestamptz,
  started_at     timestamptz,
  finished_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (queue_id, serial_number),
  foreign key (salon_id, queue_id)   references public.queues (salon_id, id)   on delete restrict,
  foreign key (salon_id, booking_id) references public.bookings (salon_id, id) on delete cascade
);
create unique index queue_tickets_one_serving_idx on public.queue_tickets (queue_id) where status = 'serving';
create index queue_tickets_status_idx on public.queue_tickets (queue_id, status, serial_number);

create table public.queue_events (
  id           bigint generated always as identity primary key,
  salon_id     uuid not null references public.salons (id) on delete cascade,
  queue_id     uuid not null references public.queues (id) on delete cascade,
  ticket_id    uuid references public.queue_tickets (id) on delete cascade,
  event        text not null check (event in ('opened','paused','resumed','closed','issued','called','recalled','started','completed','skipped','cancelled')),
  actor_id     uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index queue_events_queue_idx on public.queue_events (queue_id, id);

-- A row is a reserved span of a barber's time. Free slots are computed, never stored.
create table public.appointment_slots (
  id          uuid primary key default gen_random_uuid(),
  salon_id    uuid not null,
  barber_id   uuid not null,
  booking_id  uuid not null unique,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  check (ends_at > starts_at),
  foreign key (salon_id, barber_id)  references public.barbers (salon_id, id)  on delete restrict,
  foreign key (salon_id, booking_id) references public.bookings (salon_id, id) on delete cascade,
  constraint appointment_slots_no_overlap exclude using gist
    (barber_id extensions.gist_uuid_ops with =, tstzrange(starts_at, ends_at, '[)') with &&) where (is_active)
);
create index appointment_slots_salon_idx on public.appointment_slots (salon_id, starts_at);

create table public.payments (
  id                uuid primary key default gen_random_uuid(),
  salon_id          uuid not null,
  booking_id        uuid not null,
  method            public.payment_method not null,
  status            public.payment_status not null default 'pending',
  amount_bdt        numeric(10,2) not null check (amount_bdt > 0),
  gateway_ref       text,
  gateway_payload   jsonb,
  verified_at       timestamptz,
  recorded_by       uuid references public.profiles (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (method, gateway_ref),
  foreign key (salon_id, booking_id) references public.bookings (salon_id, id) on delete restrict,
  -- A gateway payment cannot be 'paid' without a verified gateway reference.
  check (status <> 'paid' or method = 'cash' or (gateway_ref is not null and verified_at is not null))
);
create index payments_salon_idx on public.payments (salon_id, created_at desc);
create index payments_booking_idx on public.payments (booking_id);

create table public.reviews (
  id           uuid primary key default gen_random_uuid(),
  salon_id     uuid not null,
  booking_id   uuid not null unique,
  customer_id  uuid references public.profiles (id) on delete set null,
  author_name  text not null,
  rating       smallint not null check (rating between 1 and 5),
  comment      text check (char_length(comment) <= 1000),
  status       public.review_status not null default 'published',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  foreign key (salon_id, booking_id) references public.bookings (salon_id, id) on delete cascade
);
create index reviews_salon_idx on public.reviews (salon_id, status, created_at desc);

create table public.favorites (
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  salon_id    uuid not null references public.salons (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (profile_id, salon_id)
);
create index favorites_salon_idx on public.favorites (salon_id);

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  salon_id    uuid references public.salons (id) on delete cascade,
  kind        text not null,
  data        jsonb not null default '{}',
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_profile_idx on public.notifications (profile_id, created_at desc);

create table public.subscription_plans (
  id                uuid primary key default gen_random_uuid(),
  code              text not null unique,
  name              text not null,
  monthly_price_bdt numeric(10,2) not null check (monthly_price_bdt >= 0),
  is_active         boolean not null default true
);

create table public.salon_subscriptions (
  id                  uuid primary key default gen_random_uuid(),
  salon_id            uuid not null references public.salons (id) on delete cascade,
  plan_id             uuid not null references public.subscription_plans (id),
  status              public.subscription_status not null,
  current_period_end  timestamptz not null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create unique index salon_subscriptions_live_idx on public.salon_subscriptions (salon_id) where status <> 'cancelled';

create table public.complaints (
  id           uuid primary key default gen_random_uuid(),
  salon_id     uuid references public.salons (id) on delete set null,
  booking_id   uuid references public.bookings (id) on delete set null,
  customer_id  uuid references public.profiles (id) on delete set null,
  body         text not null check (char_length(btrim(body)) between 10 and 2000),
  status       public.complaint_status not null default 'open',
  resolution   text check (char_length(resolution) <= 2000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index complaints_status_idx on public.complaints (status, created_at);

create table public.audit_logs (
  id          bigint generated always as identity primary key,
  salon_id    uuid,
  actor_id    uuid,
  action      text not null,
  entity      text not null,
  entity_id   text not null,
  changes     jsonb,
  created_at  timestamptz not null default now()
);
create index audit_logs_salon_idx on public.audit_logs (salon_id, id desc);

create table private.rate_limits (
  key           text primary key,
  hits          integer not null,
  window_start  timestamptz not null
);
