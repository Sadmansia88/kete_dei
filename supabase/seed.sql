-- Development data only. `supabase db reset` loads this locally; it is never pushed to a hosted project.
-- Every account below uses the password: KeteDei-dev-2026
do $$
declare
  u record;
  v_owner uuid := '00000000-0000-4000-8000-000000000002';
  v_salon public.salons;
begin
  for u in select * from (values
    ('00000000-0000-4000-8000-000000000001'::uuid, 'admin@ketedei.test',    'Nusrat Jahan',  '+8801700000001'),
    ('00000000-0000-4000-8000-000000000002'::uuid, 'owner@ketedei.test',    'Rafiq Hasan',   '+8801700000002'),
    ('00000000-0000-4000-8000-000000000003'::uuid, 'barber@ketedei.test',   'Sohel Rana',    '+8801700000003'),
    ('00000000-0000-4000-8000-000000000004'::uuid, 'customer@ketedei.test', 'Tanvir Ahmed',  '+8801700000004')
  ) as t(id, email, full_name, phone) loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('KeteDei-dev-2026', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', u.full_name, 'phone', u.phone),
      now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id, u.id::text, 'email', jsonb_build_object('sub', u.id::text, 'email', u.email), now(), now(), now());
  end loop;
  update public.profiles set platform_role = 'super_admin' where id = '00000000-0000-4000-8000-000000000001';

  -- Act as the owner so the salons go through the same function the app uses.
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_owner, 'role', 'authenticated')::text, true);

  v_salon := public.register_salon('Shapla Gents Parlour', 'শাপলা জেন্টস পার্লার',
    'Classic cuts, hot-towel shaves and beard work on Satmasjid Road.', 'men', '+8801711000001',
    18::smallint, 'Dhanmondi', 'House 12, Satmasjid Road', 'Rafiq Hasan', 'TRAD/DSCC/000001');
  update public.salons set status = 'approved' where id = v_salon.id;
  insert into public.services (salon_id, name, name_bn, price_bdt, duration_minutes) values
    (v_salon.id, 'Haircut', 'চুল কাটা', 250, 30), (v_salon.id, 'Beard trim', 'দাড়ি ট্রিম', 150, 20),
    (v_salon.id, 'Hot-towel shave', 'হট টাওয়েল শেভ', 200, 25), (v_salon.id, 'Hair colour', 'চুলে রং', 900, 75);
  insert into public.barbers (salon_id, display_name) values (v_salon.id, 'Sohel Rana'), (v_salon.id, 'Kamal Uddin');
  insert into public.salon_invitations (salon_id, email, role, invited_by) values (v_salon.id, 'barber@ketedei.test', 'barber', v_owner);

  v_salon := public.register_salon('Aparajita Beauty Lounge', 'অপরাজিতা বিউটি লাউঞ্জ',
    'Hair, skin and bridal make-up for women, by appointment.', 'women', '+8801711000002',
    18::smallint, 'Uttara', 'Plot 7, Sector 4', 'Rafiq Hasan', null);
  perform set_config('request.jwt.claims', '', true);
end $$;
