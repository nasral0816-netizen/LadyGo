create table public.order_contact_details (
  order_id uuid primary key references public.orders(id) on delete cascade,
  passenger_id uuid not null references auth.users(id) on delete cascade,
  phone text,
  created_at timestamptz not null default now()
);
alter table public.order_contact_details enable row level security;
revoke all on table public.order_contact_details from public, anon, authenticated, service_role;

insert into public.order_contact_details(order_id, passenger_id, phone, created_at)
select id, passenger_id, passenger_phone, created_at
from public.orders
on conflict (order_id) do update
set passenger_id=excluded.passenger_id, phone=excluded.phone;

create or replace function public.guard_order_update()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  actor_role text;
  request_role text;
begin
  select p.role into actor_role
  from public.profiles p
  where p.id = auth.uid();

  request_role := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif((nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'), '')
  );

  if request_role = 'service_role'
     and old.status = 'arrived'
     and new.status = old.status
     and old.driver_id is not null
     and new.driver_id = old.driver_id
     and (to_jsonb(new) - array['price_rub','estimated_price_rub','price_quote_id','pricing_breakdown'])
         = (to_jsonb(old) - array['price_rub','estimated_price_rub','price_quote_id','pricing_breakdown']) then
    return new;
  end if;

  if new.passenger_id is distinct from old.passenger_id
     or new.pickup_lat is distinct from old.pickup_lat
     or new.pickup_lng is distinct from old.pickup_lng
     or new.destination_lat is distinct from old.destination_lat
     or new.destination_lng is distinct from old.destination_lng
     or new.pickup_address is distinct from old.pickup_address
     or new.destination_address is distinct from old.destination_address
     or new.requested_for is distinct from old.requested_for
     or new.notes is distinct from old.notes
     or new.created_at is distinct from old.created_at
     or new.scheduled_at is distinct from old.scheduled_at
     or new.stops is distinct from old.stops
     or new.tariff_id is distinct from old.tariff_id
     or new.estimated_price_rub is distinct from old.estimated_price_rub
     or new.payment_method is distinct from old.payment_method then
    raise exception 'Данные заказа нельзя изменить после отправки';
  end if;

  if new.status = 'cancelled'
     and old.status in ('new','accepted','arrived','in_progress')
     and new.driver_id is not distinct from old.driver_id
     and new.price_rub is not distinct from old.price_rub
     and new.cancelled_at is not null then
    if old.passenger_id = auth.uid() then
      return new;
    elsif actor_role = 'driver' and old.driver_id = auth.uid()
       and old.status in ('accepted','arrived') then
      return new;
    end if;
  end if;

  if actor_role = 'driver' then
    if old.status = 'new' and new.status = 'accepted'
       and new.driver_id = auth.uid() and new.price_rub > 0 then
      return new;
    elsif old.status = 'new' and new.status = 'declined'
       and new.driver_id is null and new.price_rub is null then
      return new;
    elsif old.driver_id = auth.uid()
       and new.driver_id = old.driver_id
       and new.price_rub = old.price_rub
       and ((old.status = 'accepted' and new.status = 'arrived')
         or (old.status = 'arrived' and new.status = 'in_progress')
         or (old.status = 'in_progress' and new.status = 'completed')) then
      return new;
    end if;
  elsif actor_role = 'passenger'
        and old.passenger_id = auth.uid()
        and old.status = 'new'
        and new.status = 'cancelled'
        and new.driver_id is null
        and new.price_rub is null then
    return new;
  end if;

  raise exception 'Недопустимое изменение заказа';
end;
$function$;

create or replace function public.ladygo_create_order_from_quote(
  p_pickup_address text,
  p_destination_address text,
  p_pickup_lat double precision,
  p_pickup_lng double precision,
  p_destination_lat double precision,
  p_destination_lng double precision,
  p_payment_method text,
  p_price_quote_id uuid,
  p_passenger_phone text
)
returns public.orders
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_profile_phone text;
  v_passenger_phone text;
  v_quote public.price_quotes%rowtype;
  v_order public.orders%rowtype;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;

  select role, phone into v_role, v_profile_phone
  from public.profiles where id = v_uid;
  if v_role not in ('passenger','driver','admin') then
    raise exception 'Этот аккаунт не может создавать поездки';
  end if;

  if length(trim(coalesce(p_pickup_address,''))) < 2
     or length(trim(coalesce(p_destination_address,''))) < 2
     or p_pickup_lat not between -90 and 90
     or p_pickup_lng not between -180 and 180
     or p_destination_lat not between -90 and 90
     or p_destination_lng not between -180 and 180 then
    raise exception 'Укажи корректные адреса и точки маршрута';
  end if;

  v_passenger_phone := nullif(regexp_replace(coalesce(p_passenger_phone,''), '[^0-9+]', '', 'g'), '');
  if v_passenger_phone is not null
     and length(regexp_replace(v_passenger_phone, '[^0-9]', '', 'g')) not between 10 and 15 then
    raise exception 'Укажи корректный телефон для связи';
  end if;
  if v_passenger_phone is null then
    v_passenger_phone := nullif(regexp_replace(coalesce(v_profile_phone,''), '[^0-9+]', '', 'g'), '');
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text,0));
  select * into v_order from public.orders
  where passenger_id = v_uid and status in ('new','accepted','arrived','in_progress')
  limit 1 for update;
  if found then return v_order; end if;

  select * into v_quote from public.price_quotes
  where id = p_price_quote_id and passenger_id = v_uid for update;
  if not found or v_quote.consumed_at is not null or v_quote.expires_at <= now() then
    raise exception 'Расчёт цены истёк или уже использован';
  end if;

  if v_quote.pickup_lat is null or v_quote.pickup_lng is null
     or v_quote.destination_lat is null or v_quote.destination_lng is null
     or abs(v_quote.pickup_lat-p_pickup_lat) > 0.00001
     or abs(v_quote.pickup_lng-p_pickup_lng) > 0.00001
     or abs(v_quote.destination_lat-p_destination_lat) > 0.00001
     or abs(v_quote.destination_lng-p_destination_lng) > 0.00001 then
    raise exception 'Маршрут не совпадает с расчётом цены';
  end if;

  insert into public.orders(
    passenger_id, driver_id, pickup_address, destination_address,
    pickup_lat, pickup_lng, destination_lat, destination_lng, tariff_id,
    estimated_price_rub, payment_method, service_type, price_quote_id, status
  ) values (
    v_uid, null, trim(p_pickup_address), trim(p_destination_address),
    p_pickup_lat, p_pickup_lng, p_destination_lat, p_destination_lng, v_quote.tariff_id,
    v_quote.amount_rub,
    case when p_payment_method='transfer_to_driver' then 'transfer_to_driver' else 'cash' end,
    case when v_quote.tariff_id='comfort_plus' then 'courier' else 'ride' end,
    v_quote.id, 'new'
  ) returning * into v_order;

  insert into public.order_contact_details(order_id, passenger_id, phone, created_at)
  values (v_order.id, v_uid, v_passenger_phone, v_order.created_at)
  on conflict (order_id) do update set passenger_id=excluded.passenger_id, phone=excluded.phone;

  return v_order;
end;
$function$;

create or replace function public.ladygo_get_assigned_passenger_contact(p_order_id uuid)
returns table(full_name text, phone text)
language sql
stable
security definer
set search_path to 'public', 'auth', 'pg_temp'
as $function$
  select
    coalesce(
      nullif(u.raw_user_meta_data->>'full_name', ''),
      nullif(u.raw_user_meta_data->>'name', ''),
      'Пассажир LadyGo'
    ) as full_name,
    coalesce(nullif(cd.phone, ''), nullif(p.phone, '')) as phone
  from public.orders o
  join public.profiles p on p.id = o.passenger_id
  join auth.users u on u.id = o.passenger_id
  left join public.order_contact_details cd
    on cd.order_id = o.id and cd.passenger_id = o.passenger_id
  where o.id = p_order_id
    and o.driver_id = auth.uid()
    and o.status in ('accepted','arrived','in_progress')
    and exists (
      select 1 from public.contact_shares cs
      where cs.order_id = o.id
        and cs.passenger_id = o.passenger_id
        and cs.driver_id = o.driver_id
        and cs.expires_at > now()
    )
  limit 1;
$function$;

alter table public.orders drop column passenger_phone;
