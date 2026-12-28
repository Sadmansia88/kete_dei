-- Kete Dei · Phase 4 · money taken at the salon, reviews, complaints, reports, subscriptions, platform settings
alter type public.payment_method add value 'mobile'; -- bKash or Nagad sent to the salon's own number and checked by staff

-- 1. Payments recorded by staff. They are not gateway payments and never claim to be.
alter table public.payments drop constraint payments_check;
alter table public.payments add constraint payments_check check (
  status <> 'paid' or method::text in ('cash', 'mobile') or (gateway_ref is not null and verified_at is not null));
alter table public.payments add column note text check (char_length(note) <= 100);
grant select (note) on public.payments to authenticated;
-- The desk takes the money, so receptionists must see what is already paid.
drop policy "customer, salon managers or admin" on public.payments;
create policy "customer, salon desk or admin" on public.payments for select to authenticated
  using (private.has_salon_role(salon_id, '{owner,manager,receptionist}') or (select private.is_super_admin())
         or exists (select 1 from public.bookings b where b.id = booking_id and b.customer_id = (select auth.uid())));
create trigger announce_change after insert or update on public.payments for each row execute function private.announce_change();

create function public.record_payment(p_booking_id uuid, p_amount numeric, p_method public.payment_method, p_note text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare k record; v_id uuid;
begin
  select * into k from private.booking_for_update(p_booking_id); -- locks the booking, so a double tap waits here
  if not k.is_desk then raise exception 'not_authorized' using errcode = '42501'; end if;
  if (k.b).status not in ('in_service', 'completed') then raise exception 'payment_not_ready' using errcode = 'P0001'; end if;
  if p_method::text not in ('cash', 'mobile') then raise exception 'not_authorized' using errcode = '42501'; end if;
  if exists (select 1 from public.payments where booking_id = p_booking_id and status = 'paid') then
    raise exception 'already_paid' using errcode = 'P0001';
  end if;
  insert into public.payments (salon_id, booking_id, method, status, amount_bdt, note, recorded_by)
  values ((k.b).salon_id, p_booking_id, p_method, 'paid', p_amount, nullif(btrim(p_note), ''), auth.uid()) returning id into v_id;
  return v_id;
end $$;

-- A mistake is cancelled, not deleted, so the record of it stays.
create function public.void_payment(p_payment_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.payments;
begin
  select * into p from public.payments where id = p_payment_id for update;
  if not found or not private.has_salon_role(p.salon_id, '{owner,manager}') then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p.status <> 'paid' or p.method::text not in ('cash', 'mobile') then raise exception 'invalid_transition' using errcode = 'P0001'; end if;
  update public.payments set status = 'cancelled' where id = p.id;
end $$;

-- 2. Reviews, from customers who were really served
alter table public.reviews add constraint reviews_salon_id_fkey foreign key (salon_id) references public.salons (id) on delete cascade;
revoke select on public.reviews from anon, authenticated;
grant select (id, salon_id, author_name, rating, comment, status, created_at) on public.reviews to anon, authenticated;
grant select (booking_id) on public.reviews to authenticated; -- a customer finds their own review by it
create policy "salon reads its own" on public.reviews for select to authenticated using (private.is_salon_member(salon_id));

create function public.submit_review(p_booking_id uuid, p_rating integer, p_comment text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; v_name text; v_id uuid; v_new boolean;
begin
  select * into b from public.bookings where id = p_booking_id and customer_id = auth.uid() for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if b.status <> 'completed' then raise exception 'review_not_ready' using errcode = 'P0001'; end if;
  if private.is_salon_member(b.salon_id) then raise exception 'own_salon' using errcode = 'P0001'; end if;
  if b.business_date < current_date - 60 then raise exception 'review_closed' using errcode = 'P0001'; end if;
  -- "Tanvir Ahmed" is shown as "Tanvir A."
  select btrim(split_part(btrim(full_name), ' ', 1) || case when strpos(btrim(full_name), ' ') > 0
           then ' ' || left(regexp_replace(btrim(full_name), '^.*\s', ''), 1) || '.' else '' end) into v_name
  from public.profiles where id = b.customer_id;
  v_new := not exists (select 1 from public.reviews where booking_id = b.id);
  insert into public.reviews (salon_id, booking_id, customer_id, author_name, rating, comment)
  values (b.salon_id, b.id, b.customer_id, v_name, p_rating, nullif(btrim(p_comment), ''))
  -- Changing a review does not bring back one the admin has hidden.
  on conflict (booking_id) do update set rating = excluded.rating, comment = excluded.comment returning id into v_id;
  if v_new then perform private.notify_salon(b, 'review_new'); end if;
  return v_id;
end $$;

create function public.moderate_review(p_review_id uuid, p_status public.review_status) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_super_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  update public.reviews set status = p_status where id = p_review_id;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
end $$;

create or replace view public.salon_cards with (security_invoker = true) as
  select s.id, s.slug, s.name, s.name_bn, s.description, s.audience, s.area, s.cover_path, s.district_id, s.latitude, s.longitude, s.created_at,
    d.name as district_name, d.name_bn as district_name_bn,
    (select min(v.price_bdt) from public.services v where v.salon_id = s.id and v.is_active and v.archived_at is null) as min_price,
    coalesce(private.salon_window(s.id, private.business_date(s.id)) @> now(), false) as is_open,
    r.rating, r.n as review_count
  from public.salons s join public.districts d on d.id = s.district_id
  cross join lateral (select round(avg(x.rating), 1) as rating, count(*)::integer as n from public.reviews x where x.salon_id = s.id and x.status = 'published') r
  where s.status = 'approved';
alter type public.salon_card add attribute rating numeric;
alter type public.salon_card add attribute review_count integer;

create or replace function public.search_salons(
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
  select f.id, f.slug, f.name, f.name_bn, f.description, f.audience, f.area, f.cover_path, f.district_name, f.district_name_bn, f.min_price, f.is_open, f.km, f.rating, f.review_count
  from found f where not p_open_now or f.is_open
  order by f.km nulls last, f.is_open desc, f.created_at desc, f.id
  limit 21 offset greatest(p_offset, 0); -- one extra row tells the caller there is another page
$$;
create or replace function public.salons_by_id(p_ids uuid[]) returns setof public.salon_card
language sql stable security invoker set search_path = '' as $$
  select c.id, c.slug, c.name, c.name_bn, c.description, c.audience, c.area, c.cover_path, c.district_name, c.district_name_bn, c.min_price, c.is_open, null::double precision, c.rating, c.review_count
  from public.salon_cards c where c.id = any (p_ids) order by array_position(p_ids, c.id) limit 100;
$$;

-- 3. Complaints go to the platform, not to the salon
create function public.submit_complaint(p_booking_id uuid, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; v_id uuid;
begin
  select * into b from public.bookings where id = p_booking_id and customer_id = auth.uid() for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.complaints where booking_id = b.id and status in ('open', 'in_progress')) then
    raise exception 'already_reported' using errcode = 'P0001';
  end if;
  insert into public.complaints (salon_id, booking_id, customer_id, body) values (b.salon_id, b.id, b.customer_id, btrim(p_body)) returning id into v_id;
  return v_id;
end $$;

create function public.update_complaint(p_complaint_id uuid, p_status public.complaint_status, p_resolution text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.complaints; b public.bookings; v_answer text := nullif(btrim(p_resolution), '');
begin
  if not private.is_super_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  select * into c from public.complaints where id = p_complaint_id for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if c.status not in ('open', 'in_progress') or p_status = 'open' or p_status = c.status then raise exception 'invalid_transition' using errcode = 'P0001'; end if;
  if p_status in ('resolved', 'dismissed') and v_answer is null then raise exception 'reason_required' using errcode = 'P0001'; end if;
  update public.complaints set status = p_status, resolution = v_answer where id = c.id;
  if p_status in ('resolved', 'dismissed') then
    select * into b from public.bookings where id = c.booking_id;
    if found then perform private.notify(c.customer_id, b, 'complaint_answered'); end if;
  end if;
end $$;

-- 4. Salon reports. Money is what staff recorded as taken, counted on the day of the visit.
create function private.report_range(p_from date, p_to date) returns daterange
language plpgsql immutable set search_path = '' as $$
begin
  if p_from is null or p_to is null or p_from > p_to or p_to - p_from > 366 then raise exception 'bad_range' using errcode = 'P0001'; end if;
  return daterange(p_from, p_to, '[]');
end $$;
-- One row per booking, with what was paid for it.
create function private.booking_money(p_salon uuid, p_range daterange)
returns table (id uuid, salon_id uuid, barber_id uuid, day date, status public.booking_status, source public.booking_source, total numeric, taken numeric, by_mobile numeric)
language sql stable security definer set search_path = '' as $$
  select b.id, b.salon_id, b.barber_id, b.business_date, b.status, b.source, b.total_bdt, coalesce(p.taken, 0), coalesce(p.by_mobile, 0)
  from public.bookings b
  left join lateral (select sum(x.amount_bdt) as taken, sum(x.amount_bdt) filter (where x.method::text <> 'cash') as by_mobile
                     from public.payments x where x.booking_id = b.id and x.status = 'paid') p on true
  where (p_salon is null or b.salon_id = p_salon) and b.business_date between lower(p_range) and upper(p_range) - 1;
$$;

create function public.salon_report(p_salon_id uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r daterange; v_days integer; v jsonb;
begin
  if not private.has_salon_role(p_salon_id, '{owner,manager}') then raise exception 'not_authorized' using errcode = '42501'; end if;
  r := private.report_range(p_from, p_to);
  v_days := p_to - p_from + 1;
  with m as materialized (select * from private.booking_money(p_salon_id, r))
  select jsonb_build_object(
    'taken', (select coalesce(sum(taken), 0) from m),
    'taken_mobile', (select coalesce(sum(by_mobile), 0) from m),
    'taken_before', (select coalesce(sum(taken), 0) from private.booking_money(p_salon_id, daterange(p_from - v_days, p_from))),
    'completed', (select count(*) from m where status = 'completed'),
    'cancelled', (select count(*) from m where status = 'cancelled'),
    'no_show', (select count(*) from m where status = 'no_show'),
    'walk_in', (select count(*) from m where status = 'completed' and source = 'walk_in'),
    'unpaid', (select count(*) from m where status = 'completed' and taken = 0 and total > 0),
    'unpaid_total', (select coalesce(sum(total), 0) from m where status = 'completed' and taken = 0),
    'waiting', (select count(*) from m where status in ('pending', 'confirmed')),
    'days', (select jsonb_agg(jsonb_build_object('date', d::date, 'taken', coalesce(x.taken, 0), 'completed', coalesce(x.n, 0)) order by d)
             from generate_series(p_from, p_to, interval '1 day') d
             left join (select day, sum(taken) as taken, count(*) filter (where status = 'completed') as n from m group by day) x on x.day = d::date),
    'barbers', (select coalesce(jsonb_agg(to_jsonb(x) order by x.taken desc, x.completed desc, x.name), '[]') from (
             select b.display_name as name, count(*) filter (where m.status = 'completed') as completed, sum(m.taken) as taken
             from m join public.barbers b on b.id = m.barber_id group by b.id having count(*) filter (where m.status = 'completed') > 0 or sum(m.taken) > 0) x),
    'services', (select coalesce(jsonb_agg(to_jsonb(x) order by x.times desc, x.name), '[]') from (
             select v.name, v.name_bn, count(*) as times, sum(i.price_bdt) as listed from m
             join public.booking_items i on i.booking_id = m.id join public.services v on v.id = i.service_id
             where m.status = 'completed' group by v.id order by count(*) desc, v.name limit 20) x)
  ) into v;
  return v;
end $$;

-- People who gave an account or a phone number. Walk-ins without a number cannot be told apart, so they are left out.
create function public.salon_customers(p_salon_id uuid, p_query text default null, p_offset integer default 0)
returns table (key text, name text, phone text, registered boolean, visits bigint, no_shows bigint, last_visit date, spent numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_salon_role(p_salon_id, '{owner,manager}') then raise exception 'not_authorized' using errcode = '42501'; end if;
  return query
  with grouped as (
    select coalesce(b.customer_id::text, b.customer_phone) as k, bool_or(b.customer_id is not null) as reg,
      (array_agg(coalesce(p.full_name, b.customer_name) order by b.created_at desc))[1] as nm,
      (array_agg(b.customer_phone order by b.created_at desc) filter (where b.customer_phone is not null))[1] as ph,
      count(*) filter (where b.status = 'completed') as v, count(*) filter (where b.status = 'no_show') as ns,
      max(b.business_date) filter (where b.status = 'completed') as lv,
      coalesce(sum((select sum(x.amount_bdt) from public.payments x where x.booking_id = b.id and x.status = 'paid')), 0) as sp
    from public.bookings b left join public.profiles p on p.id = b.customer_id
    where b.salon_id = p_salon_id and (b.customer_id is not null or b.customer_phone is not null) group by 1)
  select g.k, g.nm, g.ph, g.reg, g.v, g.ns, g.lv, g.sp from grouped g
  where private.person_matches(p_query, g.nm, null, g.ph)
  order by g.lv desc nulls last, g.nm, g.k limit 51 offset greatest(p_offset, 0);
end $$;

-- 5. Subscriptions. Fees are collected outside the site and recorded here by the admin.
create table public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete restrict,
  plan_id uuid not null references public.subscription_plans (id),
  months smallint not null check (months between 1 and 24),
  amount_bdt numeric(10,2) not null check (amount_bdt >= 0),
  note text check (char_length(note) <= 100),
  paid_until timestamptz not null,
  recorded_by uuid references public.profiles (id) on delete set null,
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now()
);
create index subscription_payments_salon_idx on public.subscription_payments (salon_id, created_at desc);
alter table public.subscription_payments enable row level security;
revoke all on public.subscription_payments from anon, authenticated;
grant select on public.subscription_payments to authenticated;
create policy "owner or admin" on public.subscription_payments for select to authenticated
  using (private.has_salon_role(salon_id, '{owner}') or (select private.is_super_admin()));

create function public.save_plan(p_id uuid, p_name text, p_price numeric, p_is_active boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := p_id;
begin
  if not private.is_super_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  if v_id is null then
    insert into public.subscription_plans (code, name, monthly_price_bdt, is_active) values (gen_random_uuid()::text, btrim(p_name), p_price, p_is_active) returning id into v_id;
  else
    update public.subscription_plans set name = btrim(p_name), monthly_price_bdt = p_price, is_active = p_is_active where id = v_id;
    if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  end if;
  return v_id;
end $$;

create function public.record_subscription_payment(p_key uuid, p_salon_id uuid, p_plan_id uuid, p_months integer, p_amount numeric, p_note text default null) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare s public.salon_subscriptions; v_until timestamptz;
begin
  if not private.is_super_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  perform 1 from public.salons where id = p_salon_id for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  select paid_until into v_until from public.subscription_payments where idempotency_key = p_key;
  if found then return v_until; end if;
  select * into s from public.salon_subscriptions where salon_id = p_salon_id and status <> 'cancelled';
  -- Paying early adds to the time left. Paying late starts today.
  v_until := greatest(now(), s.current_period_end) + make_interval(months => p_months);
  if s.id is null then
    insert into public.salon_subscriptions (salon_id, plan_id, status, current_period_end) values (p_salon_id, p_plan_id, 'active', v_until);
  else
    update public.salon_subscriptions set plan_id = p_plan_id, status = 'active', current_period_end = v_until where id = s.id;
  end if;
  insert into public.subscription_payments (salon_id, plan_id, months, amount_bdt, note, paid_until, recorded_by, idempotency_key)
  values (p_salon_id, p_plan_id, p_months, p_amount, nullif(btrim(p_note), ''), v_until, auth.uid(), p_key);
  return v_until;
end $$;

create function public.cancel_subscription(p_salon_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_super_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  update public.salon_subscriptions set status = 'cancelled' where salon_id = p_salon_id and status <> 'cancelled';
  if not found then raise exception 'invalid_transition' using errcode = 'P0001'; end if;
end $$;

-- 6. Platform settings: one row
create table public.platform_settings (
  id boolean primary key default true check (id),
  registrations_open boolean not null default true,
  support_phone text check (support_phone ~ '^\+8801[3-9][0-9]{8}$'),
  support_email text check (char_length(support_email) <= 254 and support_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  notice text check (char_length(notice) <= 200),
  notice_bn text check (char_length(notice_bn) <= 200),
  updated_at timestamptz not null default now()
);
insert into public.platform_settings default values;
alter table public.platform_settings enable row level security;
revoke all on public.platform_settings from anon, authenticated;
grant select on public.platform_settings to anon, authenticated;
create policy "shown to everyone" on public.platform_settings for select using (true);
create trigger touch_updated_at before update on public.platform_settings for each row execute function private.touch_updated_at();

create function public.save_platform_settings(p_registrations_open boolean, p_support_phone text, p_support_email text, p_notice text, p_notice_bn text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_super_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  update public.platform_settings set registrations_open = p_registrations_open, support_phone = nullif(p_support_phone, ''),
    support_email = nullif(p_support_email, ''), notice = nullif(btrim(p_notice), ''), notice_bn = nullif(btrim(p_notice_bn), '') where id;
end $$;
create function private.registrations_open() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not (select registrations_open from public.platform_settings) then raise exception 'registrations_closed' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger registrations_open before insert on public.salons for each row execute function private.registrations_open();

create trigger write_audit after insert or update or delete on public.subscription_plans    for each row execute function private.write_audit();
create trigger write_audit after insert or update or delete on public.subscription_payments for each row execute function private.write_audit();
create trigger write_audit after update on public.platform_settings for each row execute function private.write_audit();

-- 7. Admin reports
create function public.admin_report(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r daterange; v jsonb;
begin
  if not private.is_super_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  r := private.report_range(p_from, p_to);
  with m as materialized (select * from private.booking_money(null, r)),
  fees as materialized (select (created_at at time zone 'Asia/Dhaka')::date as day, amount_bdt from public.subscription_payments
                        where (created_at at time zone 'Asia/Dhaka')::date between p_from and p_to)
  select jsonb_build_object(
    'salons_live', (select count(*) from public.salons where status = 'approved'),
    'salons_pending', (select count(*) from public.salons where status = 'pending'),
    'accounts', (select count(*) from public.profiles),
    'accounts_new', (select count(*) from public.profiles where (created_at at time zone 'Asia/Dhaka')::date between p_from and p_to),
    'complaints_open', (select count(*) from public.complaints where status in ('open', 'in_progress')),
    'subscriptions_late', (select count(*) from public.salon_subscriptions where status <> 'cancelled' and current_period_end < now()),
    'bookings', (select count(*) from m),
    'completed', (select count(*) from m where status = 'completed'),
    'cancelled', (select count(*) from m where status = 'cancelled'),
    'no_show', (select count(*) from m where status = 'no_show'),
    'walk_in', (select count(*) from m where source = 'walk_in'),
    'taken', (select coalesce(sum(taken), 0) from m),
    'fees', (select coalesce(sum(amount_bdt), 0) from fees),
    'days', (select jsonb_agg(jsonb_build_object('date', d::date, 'bookings', coalesce(x.n, 0), 'taken', coalesce(x.taken, 0), 'fees', coalesce(f.total, 0)) order by d)
             from generate_series(p_from, p_to, interval '1 day') d
             left join (select day, count(*) as n, sum(taken) as taken from m group by day) x on x.day = d::date
             left join (select day, sum(amount_bdt) as total from fees group by day) f on f.day = d::date)
  ) into v;
  return v;
end $$;

create function public.admin_salon_report(p_from date, p_to date)
returns table (salon_id uuid, slug text, name text, name_bn text, area text, status public.salon_status, bookings bigint, completed bigint, cancelled bigint, no_shows bigint,
               taken numeric, rating numeric, review_count bigint, plan text, paid_until timestamptz, fees numeric)
language plpgsql stable security definer set search_path = '' as $$
declare r daterange;
begin
  if not private.is_super_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  r := private.report_range(p_from, p_to);
  return query
  select s.id, s.slug, s.name, s.name_bn, s.area, s.status, coalesce(m.n, 0), coalesce(m.done, 0), coalesce(m.gone, 0), coalesce(m.missed, 0), coalesce(m.money, 0),
    v.rating, v.n, p.name, u.current_period_end,
    coalesce((select sum(f.amount_bdt) from public.subscription_payments f where f.salon_id = s.id and (f.created_at at time zone 'Asia/Dhaka')::date between p_from and p_to), 0)
  from public.salons s
  left join (select x.salon_id as sid, count(*) as n, count(*) filter (where x.status = 'completed') as done, count(*) filter (where x.status = 'cancelled') as gone,
               count(*) filter (where x.status = 'no_show') as missed, sum(x.taken) as money from private.booking_money(null, r) x group by 1) m on m.sid = s.id
  cross join lateral (select round(avg(q.rating), 1) as rating, count(*) as n from public.reviews q where q.salon_id = s.id and q.status = 'published') v
  left join public.salon_subscriptions u on u.salon_id = s.id and u.status <> 'cancelled'
  left join public.subscription_plans p on p.id = u.plan_id
  where s.status in ('approved', 'suspended') or m.n > 0
  order by coalesce(m.money, 0) desc, coalesce(m.n, 0) desc, s.name, s.id limit 1000;
end $$;

create function public.admin_bookings(p_query text default null, p_status public.booking_status default null, p_offset integer default 0)
returns table (id uuid, created_at timestamptz, business_date date, status public.booking_status, mode public.booking_mode, source public.booking_source, customer_name text, customer_phone text,
               salon_name text, salon_name_bn text, salon_slug text, barber text, serial integer, starts_at timestamptz, total numeric, taken numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_super_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  return query
  select b.id, b.created_at, b.business_date, b.status, b.mode, b.source, b.customer_name, b.customer_phone, s.name, s.name_bn, s.slug, c.display_name, t.serial_number::integer, a.starts_at, b.total_bdt,
    coalesce((select sum(x.amount_bdt) from public.payments x where x.booking_id = b.id and x.status = 'paid'), 0)
  from public.bookings b join public.salons s on s.id = b.salon_id left join public.barbers c on c.id = b.barber_id
  left join public.queue_tickets t on t.booking_id = b.id left join public.appointment_slots a on a.booking_id = b.id
  where (p_status is null or b.status = p_status)
    and private.person_matches(p_query, concat_ws(' ', b.customer_name, s.name, s.name_bn), null, b.customer_phone)
  order by b.created_at desc, b.id limit 51 offset greatest(p_offset, 0);
end $$;

create function public.admin_audit(p_entity text default null, p_offset integer default 0)
returns table (id bigint, created_at timestamptz, actor text, salon_name text, salon_name_bn text, action text, entity text, changes jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_super_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  return query select l.id, l.created_at, p.full_name, s.name, s.name_bn, l.action, l.entity, l.changes
  from public.audit_logs l left join public.profiles p on p.id = l.actor_id left join public.salons s on s.id = l.salon_id
  where p_entity is null or l.entity = p_entity order by l.id desc limit 51 offset greatest(p_offset, 0);
end $$;

-- 8. Access
revoke execute on all functions in schema private from public;
do $$ declare f regprocedure; begin
  foreach f in array array[
    'public.record_payment(uuid,numeric,public.payment_method,text)', 'public.void_payment(uuid)', 'public.submit_review(uuid,integer,text)',
    'public.moderate_review(uuid,public.review_status)', 'public.submit_complaint(uuid,text)', 'public.update_complaint(uuid,public.complaint_status,text)',
    'public.salon_report(uuid,date,date)', 'public.salon_customers(uuid,text,integer)', 'public.save_plan(uuid,text,numeric,boolean)',
    'public.record_subscription_payment(uuid,uuid,uuid,integer,numeric,text)', 'public.cancel_subscription(uuid)',
    'public.save_platform_settings(boolean,text,text,text,text)', 'public.admin_report(date,date)', 'public.admin_salon_report(date,date)',
    'public.admin_bookings(text,public.booking_status,integer)', 'public.admin_audit(text,integer)']::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
