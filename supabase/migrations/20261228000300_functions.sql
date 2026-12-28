-- Kete Dei · 3/6 · permission helpers and triggers
create function private.is_super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and platform_role = 'super_admin');
$$;

create function private.has_salon_role(p_salon uuid, p_roles public.salon_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.salon_members
                 where salon_id = p_salon and profile_id = auth.uid() and role = any (p_roles));
$$;

create function private.is_salon_member(p_salon uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.salon_members where salon_id = p_salon and profile_id = auth.uid());
$$;

create function private.salon_is_public(p_salon uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.salons where id = p_salon and status = 'approved');
$$;

create function private.is_own_barber(p_barber uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.barbers b
    join public.salon_members m on m.salon_id = b.salon_id and m.profile_id = b.profile_id
    where b.id = p_barber and b.profile_id = auth.uid());
$$;

-- Owners, managers and receptionists see a salon's bookings; a barber sees only their own; a customer sees theirs.
create function private.can_view_booking(p_booking uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.bookings b
    where b.id = p_booking
      and (b.customer_id = auth.uid()
           or private.has_salon_role(b.salon_id, '{owner,manager,receptionist}')
           or private.is_own_barber(b.barber_id)
           or private.is_super_admin()));
$$;

create function private.shares_salon_as_manager(p_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.salon_members mine
    join public.salon_members theirs on theirs.salon_id = mine.salon_id
    where mine.profile_id = auth.uid() and mine.role in ('owner', 'manager') and theirs.profile_id = p_profile);
$$;

create function private.confirmed_email() returns text
language sql stable security definer set search_path = '' as $$
  select lower(email) from auth.users where id = auth.uid() and email_confirmed_at is not null;
$$;

create function private.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['profiles','salons','salon_members','services','barbers','bookings','queues',
    'queue_tickets','payments','reviews','salon_subscriptions','complaints'] loop
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function private.touch_updated_at()', t);
  end loop;
end $$;

-- Sign-up metadata is user input: only name, phone and language are read, and bad values are dropped.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_name  text := btrim(coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  v_phone text := new.raw_user_meta_data ->> 'phone';
begin
  if char_length(v_name) not between 2 and 80 then
    v_name := rpad(left(split_part(coalesce(new.email, 'Customer'), '@', 1), 80), 2, '_');
  end if;
  if v_phone !~ '^\+8801[3-9][0-9]{8}$' or exists (select 1 from public.profiles where phone = v_phone) then
    v_phone := null;
  end if;
  insert into public.profiles (id, full_name, phone, locale)
  values (new.id, v_name, v_phone,
          case when new.raw_user_meta_data ->> 'locale' = 'bn' then 'bn' else 'en' end::public.app_locale);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.keep_one_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner') then
    -- Lock the salon so two owners cannot remove each other at the same moment.
    perform 1 from public.salons where id = old.salon_id for update;
    if found and not exists (select 1 from public.salon_members
                             where salon_id = old.salon_id and role = 'owner' and id <> old.id) then
      raise exception 'last_owner' using errcode = 'P0001';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger keep_one_owner before update of role or delete on public.salon_members
  for each row execute function private.keep_one_owner();

create function private.write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_changes jsonb;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, jsonb_build_array(v_old -> n.key, n.value)) into v_changes
    from jsonb_each(v_new) n where n.key <> 'updated_at' and n.value is distinct from v_old -> n.key;
    if v_changes is null then return null; end if;
  end if;
  insert into public.audit_logs (salon_id, actor_id, action, entity, entity_id, changes)
  values (case when tg_table_name = 'salons' then (v_row ->> 'id')::uuid else (v_row ->> 'salon_id')::uuid end,
          auth.uid(), lower(tg_op), tg_table_name, coalesce(v_row ->> 'id', v_row ->> 'salon_id'), v_changes);
  return null;
end $$;

do $$ declare t text; begin
  foreach t in array array['salons','salon_verifications','salon_members','salon_invitations','services','barbers',
    'business_hours','bookings','payments','reviews','salon_subscriptions','complaints'] loop
    execute format('create trigger write_audit after insert or update or delete on public.%I for each row execute function private.write_audit()', t);
  end loop;
end $$;
create trigger write_audit after update of platform_role on public.profiles
  for each row when (old.platform_role is distinct from new.platform_role) execute function private.write_audit();
