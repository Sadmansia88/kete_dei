-- Kete Dei · 1/6 · extensions, enums, identity and salon tables
create schema if not exists extensions;
create schema if not exists private;
create extension if not exists btree_gist with schema extensions;

create type public.platform_role   as enum ('customer', 'super_admin');
create type public.salon_role      as enum ('owner', 'manager', 'receptionist', 'barber');
create type public.salon_status    as enum ('pending', 'approved', 'rejected', 'suspended');
create type public.salon_audience  as enum ('men', 'women', 'unisex');
create type public.app_locale      as enum ('en', 'bn');

-- One row per auth user, created by trigger. Salon roles live in salon_members, not here.
create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  full_name      text not null check (char_length(btrim(full_name)) between 2 and 80),
  phone          text unique check (phone ~ '^\+8801[3-9][0-9]{8}$'),
  locale         public.app_locale not null default 'en',
  platform_role  public.platform_role not null default 'customer',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table public.divisions (
  id       smallint primary key,
  name     text not null unique,
  name_bn  text not null unique
);

create table public.districts (
  id           smallint primary key,
  division_id  smallint not null references public.divisions (id),
  name         text not null unique,
  name_bn      text not null
);
create index districts_division_idx on public.districts (division_id);

-- Only facts that are safe to publish. Anything private goes in salon_verifications.
create table public.salons (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name          text not null check (char_length(btrim(name)) between 2 and 80),
  name_bn       text check (char_length(btrim(name_bn)) between 2 and 80),
  description   text check (char_length(description) <= 1000),
  audience      public.salon_audience not null default 'unisex',
  phone         text not null check (phone ~ '^\+8801[3-9][0-9]{8}$'),
  district_id   smallint not null references public.districts (id),
  area          text not null check (char_length(btrim(area)) between 2 and 80),
  address_line  text not null check (char_length(btrim(address_line)) between 5 and 200),
  latitude      double precision check (latitude between 20 and 27),
  longitude     double precision check (longitude between 88 and 93),
  timezone      text not null default 'Asia/Dhaka',
  status        public.salon_status not null default 'pending',
  auto_confirm_appointments boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check ((latitude is null) = (longitude is null))
);
create index salons_status_district_idx on public.salons (status, district_id);

create table public.salon_verifications (
  salon_id          uuid primary key references public.salons (id) on delete cascade,
  contact_name      text not null check (char_length(btrim(contact_name)) between 2 and 80),
  trade_license_no  text check (char_length(trade_license_no) <= 60),
  decision_reason   text check (char_length(decision_reason) <= 500),
  submitted_at      timestamptz not null default now(),
  reviewed_at       timestamptz,
  reviewed_by       uuid references public.profiles (id) on delete set null
);

create table public.salon_members (
  id          uuid primary key default gen_random_uuid(),
  salon_id    uuid not null references public.salons (id) on delete cascade,
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  role        public.salon_role not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (salon_id, profile_id)
);
create index salon_members_profile_idx on public.salon_members (profile_id);

-- Staff join by accepting an invitation, so an owner never learns who has an account.
create table public.salon_invitations (
  id           uuid primary key default gen_random_uuid(),
  salon_id     uuid not null references public.salons (id) on delete cascade,
  email        text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role         public.salon_role not null check (role <> 'owner'),
  invited_by   uuid references public.profiles (id) on delete set null,
  expires_at   timestamptz not null default now() + interval '14 days',
  accepted_at  timestamptz,
  created_at   timestamptz not null default now()
);
create unique index salon_invitations_open_idx on public.salon_invitations (salon_id, email) where accepted_at is null;
create index salon_invitations_email_idx on public.salon_invitations (email) where accepted_at is null;

create table public.services (
  id                uuid primary key default gen_random_uuid(),
  salon_id          uuid not null references public.salons (id) on delete cascade,
  name              text not null check (char_length(btrim(name)) between 2 and 80),
  name_bn           text check (char_length(btrim(name_bn)) between 2 and 80),
  description       text check (char_length(description) <= 500),
  price_bdt         numeric(10,2) not null check (price_bdt between 0 and 1000000),
  duration_minutes  smallint not null check (duration_minutes between 5 and 480),
  is_active         boolean not null default true,
  archived_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (salon_id, id)
);
create unique index services_name_idx on public.services (salon_id, lower(btrim(name))) where archived_at is null;

create table public.barbers (
  id            uuid primary key default gen_random_uuid(),
  salon_id      uuid not null references public.salons (id) on delete cascade,
  profile_id    uuid references public.profiles (id) on delete set null,
  display_name  text not null check (char_length(btrim(display_name)) between 2 and 80),
  bio           text check (char_length(bio) <= 500),
  is_active     boolean not null default true,
  archived_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (salon_id, id),
  unique (salon_id, profile_id)
);
create index barbers_profile_idx on public.barbers (profile_id);

-- The composite foreign keys make it impossible to link one salon's barber to another's service.
create table public.barber_services (
  salon_id    uuid not null,
  barber_id   uuid not null,
  service_id  uuid not null,
  primary key (barber_id, service_id),
  foreign key (salon_id, barber_id)  references public.barbers (salon_id, id)  on delete cascade,
  foreign key (salon_id, service_id) references public.services (salon_id, id) on delete cascade
);
create index barber_services_service_idx on public.barber_services (salon_id, service_id);

-- weekday: 0 = Sunday … 6 = Saturday, matching PostgreSQL's extract(dow).
create table public.business_hours (
  salon_id   uuid not null references public.salons (id) on delete cascade,
  weekday    smallint not null check (weekday between 0 and 6),
  is_closed  boolean not null default false,
  opens_at   time,
  closes_at  time,
  primary key (salon_id, weekday),
  check (is_closed or (opens_at is not null and closes_at is not null and closes_at > opens_at))
);

create table public.salon_closures (
  id         uuid primary key default gen_random_uuid(),
  salon_id   uuid not null references public.salons (id) on delete cascade,
  closed_on  date not null,
  reason     text check (char_length(reason) <= 120),
  unique (salon_id, closed_on)
);

create table public.barber_shifts (
  id           uuid primary key default gen_random_uuid(),
  salon_id     uuid not null,
  barber_id    uuid not null,
  weekday      smallint not null check (weekday between 0 and 6),
  starts_at    time not null,
  ends_at      time not null,
  break_start  time,
  break_end    time,
  unique (barber_id, weekday),
  foreign key (salon_id, barber_id) references public.barbers (salon_id, id) on delete cascade,
  check (ends_at > starts_at),
  check ((break_start is null) = (break_end is null)),
  check (break_start is null or (break_start >= starts_at and break_end <= ends_at and break_end > break_start))
);
create index barber_shifts_salon_idx on public.barber_shifts (salon_id);
