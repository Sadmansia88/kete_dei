-- Kete Dei · service categories, so a customer can look for "shave" and not only for a name
create type public.service_category as enum ('haircut', 'shave', 'beard', 'kids', 'styling', 'hair_color', 'hair_treatment', 'massage', 'facial', 'threading', 'nails', 'makeup', 'other');
alter table public.services add column category public.service_category not null default 'other';
grant insert (category), update (category) on public.services to authenticated; -- the row rules still allow only owners and managers
create index services_category_idx on public.services (category, salon_id) where is_active and archived_at is null;

-- Services that exist already are sorted by their names. The owner can change any of them.
update public.services set category = (case
  when concat_ws(' ', name, name_bn) ~* '(kid|child|baby|বাচ্চা|শিশু)' then 'kids'
  when concat_ws(' ', name, name_bn) ~* '(beard|দাড়ি)' then 'beard'
  when concat_ws(' ', name, name_bn) ~* '(shav|শেভ)' then 'shave'
  when concat_ws(' ', name, name_bn) ~* '(colou?r|dye|highlight|কালার|রং)' then 'hair_color'
  when concat_ws(' ', name, name_bn) ~* '(rebond|keratin|spa|treatment|straight|রিবন্ডিং|স্পা)' then 'hair_treatment'
  when concat_ws(' ', name, name_bn) ~* '(massage|ম্যাসাজ|মাসাজ)' then 'massage'
  when concat_ws(' ', name, name_bn) ~* '(facial|face|ফেসিয়াল)' then 'facial'
  when concat_ws(' ', name, name_bn) ~* '(thread|wax|brow|থ্রেডিং|ওয়াক্স)' then 'threading'
  when concat_ws(' ', name, name_bn) ~* '(nail|manicure|pedicure|ম্যানিকিউর|পেডিকিউর)' then 'nails'
  when concat_ws(' ', name, name_bn) ~* '(makeup|make-up|bridal|মেকআপ|ব্রাইডাল)' then 'makeup'
  when concat_ws(' ', name, name_bn) ~* '(cut|trim|চুল কাটা|কাট)' then 'haircut'
  when concat_ws(' ', name, name_bn) ~* '(styl|blow|স্টাইল)' then 'styling'
  else 'other' end)::public.service_category;

-- A new argument makes a new function in PostgreSQL, so the old one goes first. Calls without a category still work.
drop function public.search_salons(text, smallint, public.salon_audience, boolean, double precision, double precision, integer);
create function public.search_salons(
  p_query text default null, p_district_id smallint default null, p_audience public.salon_audience default null,
  p_open_now boolean default false, p_lat double precision default null, p_lng double precision default null, p_offset integer default 0,
  p_category public.service_category default null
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
      and (p_category is null or exists (select 1 from public.services v where v.salon_id = c.id and v.category = p_category and v.is_active and v.archived_at is null))
      and (q.term is null or strpos(lower(concat_ws(' ', c.name, c.name_bn, c.area, c.district_name, c.district_name_bn)), q.term) > 0
           or exists (select 1 from public.services v where v.salon_id = c.id and v.is_active and v.archived_at is null
                      and strpos(lower(concat_ws(' ', v.name, v.name_bn)), q.term) > 0))
  )
  select f.id, f.slug, f.name, f.name_bn, f.description, f.audience, f.area, f.cover_path, f.district_name, f.district_name_bn, f.min_price, f.is_open, f.km, f.rating, f.review_count
  from found f where not p_open_now or f.is_open
  order by f.km nulls last, f.is_open desc, f.created_at desc, f.id
  limit 21 offset greatest(p_offset, 0); -- one extra row tells the caller there is another page
$$;
revoke execute on function public.search_salons(text, smallint, public.salon_audience, boolean, double precision, double precision, integer, public.service_category) from public;
grant execute on function public.search_salons(text, smallint, public.salon_audience, boolean, double precision, double precision, integer, public.service_category) to anon, authenticated;
