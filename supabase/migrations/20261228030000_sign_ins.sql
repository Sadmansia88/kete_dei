-- Kete Dei · sign-in history: who signed in, when and on what device. Passwords are never here: Supabase Auth keeps only a hash.
create table public.sign_ins (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  signed_in_at timestamptz not null default now(),
  user_agent text check (char_length(user_agent) <= 400)
);
create index sign_ins_recent_idx on public.sign_ins (signed_in_at desc, id desc);
create index sign_ins_profile_idx on public.sign_ins (profile_id, signed_in_at desc);
alter table public.sign_ins enable row level security;
revoke all on public.sign_ins from anon, authenticated;

-- Supabase Auth opens one session per sign-in, on the website and in the app alike. Refreshing a session does not open another.
create function private.on_session() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    insert into public.sign_ins (profile_id, signed_in_at, user_agent)
    values (new.user_id, coalesce(new.created_at, now()), nullif(left(new.user_agent, 400), 'node'));
  exception when others then
    raise warning 'sign-in not recorded: %', sqlerrm; -- a full log must never lock people out
  end;
  return null;
end $$;
create trigger record_sign_in after insert on auth.sessions for each row execute function private.on_session();

insert into public.sign_ins (profile_id, signed_in_at, user_agent)
select s.user_id, s.created_at, nullif(left(s.user_agent, 400), 'node')
from auth.sessions s join public.profiles p on p.id = s.user_id where s.created_at is not null order by s.created_at;

create function private.salon_roles(p_profile uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('role', m.role, 'name', s.name, 'name_bn', s.name_bn) order by m.created_at), '[]')
  from public.salon_members m join public.salons s on s.id = m.salon_id where m.profile_id = p_profile;
$$;
create function private.person_matches(p_query text, p_name text, p_email text, p_phone text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(p_query, '') = '' or strpos(lower(p_name), lower(p_query)) > 0 or strpos(lower(coalesce(p_email, '')), lower(p_query)) > 0
    or strpos(coalesce(p_phone, ''), regexp_replace(p_query, '^(\+?88)?0', '')) > 0;
$$;

-- One row more than a page (50), so the screen knows whether there is a next page.
create function public.admin_sign_ins(p_query text default null, p_offset integer default 0)
returns table (id bigint, signed_in_at timestamptz, user_agent text, full_name text, email text, phone text, platform_role public.platform_role, salons jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_super_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  return query select x.id, x.signed_in_at, x.user_agent, p.full_name, u.email::text, p.phone, p.platform_role, private.salon_roles(p.id)
  from public.sign_ins x join public.profiles p on p.id = x.profile_id join auth.users u on u.id = p.id
  where private.person_matches(p_query, p.full_name, u.email::text, p.phone)
  order by x.signed_in_at desc, x.id desc limit 51 offset greatest(p_offset, 0);
end $$;

create function public.admin_accounts(p_query text default null, p_offset integer default 0)
returns table (id uuid, joined_at timestamptz, full_name text, email text, confirmed boolean, phone text, platform_role public.platform_role, salons jsonb,
               last_sign_in_at timestamptz, sign_in_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_super_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  return query select p.id, p.created_at, p.full_name, u.email::text, u.email_confirmed_at is not null, p.phone, p.platform_role, private.salon_roles(p.id),
    c.last_at, c.n
  from public.profiles p join auth.users u on u.id = p.id
  cross join lateral (select max(x.signed_in_at) as last_at, count(*) as n from public.sign_ins x where x.profile_id = p.id) c
  where private.person_matches(p_query, p.full_name, u.email::text, p.phone)
  order by p.created_at desc, p.id limit 51 offset greatest(p_offset, 0);
end $$;

revoke execute on all functions in schema private from public;
revoke execute on function public.admin_sign_ins(text, integer), public.admin_accounts(text, integer) from public, anon, authenticated;
grant execute on function public.admin_sign_ins(text, integer), public.admin_accounts(text, integer) to authenticated;
