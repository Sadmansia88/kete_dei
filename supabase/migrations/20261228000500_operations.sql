-- Kete Dei · 5/6 · operations that must be atomic or need rights the caller does not hold
create function public.register_salon(
  p_name text, p_name_bn text, p_description text, p_audience public.salon_audience, p_phone text,
  p_district_id smallint, p_area text, p_address_line text, p_contact_name text, p_trade_license_no text
) returns public.salons
language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := auth.uid();
  v_salon public.salons;
  v_slug  text := btrim(regexp_replace(lower(p_name), '[^a-z0-9]+', '-', 'g'), '-');
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  -- Lock the caller's profile so parallel requests cannot slip past the limit.
  perform 1 from public.profiles where id = v_uid for update;
  if (select count(*) from public.salon_members m join public.salons s on s.id = m.salon_id
      where m.profile_id = v_uid and m.role = 'owner' and s.status in ('pending', 'rejected')) >= 3 then
    raise exception 'too_many_pending_salons' using errcode = 'P0001';
  end if;
  insert into public.salons (slug, name, name_bn, description, audience, phone, district_id, area, address_line)
  values (concat_ws('-', nullif(btrim(left(v_slug, 50), '-'), ''), substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
          btrim(p_name), nullif(btrim(p_name_bn), ''), nullif(btrim(p_description), ''), p_audience, p_phone,
          p_district_id, btrim(p_area), btrim(p_address_line))
  returning * into v_salon;
  insert into public.salon_verifications (salon_id, contact_name, trade_license_no)
  values (v_salon.id, btrim(p_contact_name), nullif(btrim(p_trade_license_no), ''));
  insert into public.salon_members (salon_id, profile_id, role) values (v_salon.id, v_uid, 'owner');
  insert into public.business_hours (salon_id, weekday, opens_at, closes_at)
  select v_salon.id, d, '10:00', '21:00' from generate_series(0, 6) d;
  return v_salon;
end $$;

create function public.review_salon(p_salon_id uuid, p_decision public.salon_status, p_reason text default null)
returns public.salons
language plpgsql security definer set search_path = '' as $$
declare v_salon public.salons; v_reason text := nullif(btrim(p_reason), '');
begin
  if not private.is_super_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  select * into v_salon from public.salons where id = p_salon_id for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if (v_salon.status, p_decision) not in (('pending', 'approved'), ('pending', 'rejected'),
                                          ('approved', 'suspended'), ('suspended', 'approved')) then
    raise exception 'invalid_transition' using errcode = 'P0001';
  end if;
  if p_decision in ('rejected', 'suspended') and v_reason is null then
    raise exception 'reason_required' using errcode = 'P0001';
  end if;
  update public.salons set status = p_decision where id = p_salon_id returning * into v_salon;
  update public.salon_verifications
     set decision_reason = v_reason, reviewed_at = now(), reviewed_by = auth.uid() where salon_id = p_salon_id;
  insert into public.notifications (profile_id, salon_id, kind, data)
  select profile_id, p_salon_id, 'salon_' || p_decision::text, jsonb_build_object('salon_name', v_salon.name, 'reason', v_reason)
  from public.salon_members where salon_id = p_salon_id and role = 'owner';
  return v_salon;
end $$;

create function public.resubmit_salon(p_salon_id uuid) returns public.salons
language plpgsql security definer set search_path = '' as $$
declare v_salon public.salons;
begin
  if not private.has_salon_role(p_salon_id, '{owner}') then raise exception 'not_authorized' using errcode = '42501'; end if;
  update public.salons set status = 'pending' where id = p_salon_id and status = 'rejected' returning * into v_salon;
  if not found then raise exception 'invalid_transition' using errcode = 'P0001'; end if;
  update public.salon_verifications set submitted_at = now(), decision_reason = null where salon_id = p_salon_id;
  return v_salon;
end $$;

create function public.accept_invitation(p_invitation_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_inv public.salon_invitations;
begin
  select * into v_inv from public.salon_invitations
  where id = p_invitation_id and email = private.confirmed_email() and accepted_at is null and expires_at > now() for update;
  if not found then raise exception 'invitation_invalid' using errcode = 'P0001'; end if;
  insert into public.salon_members (salon_id, profile_id, role) values (v_inv.salon_id, auth.uid(), v_inv.role)
  on conflict (salon_id, profile_id) do nothing;
  update public.salon_invitations set accepted_at = now() where id = v_inv.id;
  return v_inv.salon_id;
end $$;

-- An invitee cannot read a salon that is not public yet, so this returns just its name.
create function public.my_invitations() returns table (id uuid, salon_name text, role public.salon_role, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, s.name, i.role, i.expires_at from public.salon_invitations i join public.salons s on s.id = i.salon_id
  where i.email = private.confirmed_email() and i.accepted_at is null and i.expires_at > now() order by i.created_at;
$$;

-- Runs with the caller's rights, so RLS decides who may save hours. All seven days save together or not at all.
create function public.set_business_hours(p_salon_id uuid, p_hours jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if (select count(distinct (h ->> 'weekday')::int) from jsonb_array_elements(p_hours) h) <> 7 then
    raise exception 'seven_days_required' using errcode = 'P0001';
  end if;
  insert into public.business_hours (salon_id, weekday, is_closed, opens_at, closes_at)
  select p_salon_id, h.weekday, h.is_closed, h.opens_at, h.closes_at
  from jsonb_to_recordset(p_hours) as h(weekday smallint, is_closed boolean, opens_at time, closes_at time)
  on conflict (salon_id, weekday) do update
    set is_closed = excluded.is_closed, opens_at = excluded.opens_at, closes_at = excluded.closes_at;
end $$;

-- Fixed-window limiter. Only the API server (service role) may call it.
create function public.consume_rate_limit(p_key text, p_max integer, p_window_seconds integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_hits integer;
begin
  if random() < 0.01 then delete from private.rate_limits where window_start < now() - interval '1 day'; end if;
  insert into private.rate_limits as r (key, hits, window_start) values (p_key, 1, now())
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;
  return v_hits <= p_max;
end $$;

revoke all on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.register_salon(text, text, text, public.salon_audience, text, smallint, text, text, text, text),
  public.review_salon(uuid, public.salon_status, text), public.resubmit_salon(uuid),
  public.accept_invitation(uuid), public.my_invitations(), public.set_business_hours(uuid, jsonb)
to authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;
