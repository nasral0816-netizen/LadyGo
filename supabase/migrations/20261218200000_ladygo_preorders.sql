-- LadyGo preorders: atomic reservations for scheduled city and intercity trips.
alter table public.orders add column if not exists scheduled_at timestamptz;
create index if not exists ladygo_preorders_open_idx on public.orders(scheduled_at asc)
  where status='new' and scheduled_at is not null and driver_id is null;
create index if not exists ladygo_preorders_driver_idx on public.orders(driver_id,scheduled_at asc)
  where status='new' and scheduled_at is not null and driver_id is not null;

drop function if exists public.ladygo_create_order_from_quote(text,text,double precision,double precision,double precision,double precision,text,uuid,text,jsonb);
create or replace function public.ladygo_create_order_from_quote(
  p_pickup_address text,
  p_destination_address text,
  p_pickup_lat double precision,
  p_pickup_lng double precision,
  p_destination_lat double precision,
  p_destination_lng double precision,
  p_payment_method text,
  p_price_quote_id uuid,
  p_passenger_phone text,
  p_route_stops jsonb,
  p_scheduled_at timestamptz default null
) returns public.orders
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
  v_stop jsonb;
  v_count integer := 0;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_scheduled_at is not null and (p_scheduled_at < now() + interval '30 minutes' or p_scheduled_at > now() + interval '3 days') then
    raise exception 'Предзаказ можно оформить минимум за 30 минут и максимум за 3 дня';
  end if;
  select role,phone into v_role,v_profile_phone from public.profiles where id=v_uid;
  if v_role not in ('passenger','driver','admin') then raise exception 'Этот аккаунт не может создавать поездки'; end if;
  if length(trim(coalesce(p_pickup_address,'')))<2 or length(trim(coalesce(p_destination_address,'')))<2
     or p_pickup_lat not between -90 and 90 or p_pickup_lng not between -180 and 180
     or p_destination_lat not between -90 and 90 or p_destination_lng not between -180 and 180 then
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
  if p_route_stops is null or jsonb_typeof(p_route_stops)<>'array' or jsonb_array_length(p_route_stops)>4 then
    raise exception 'Можно добавить не более четырёх промежуточных остановок';
  end if;
  for v_stop in select value from jsonb_array_elements(p_route_stops)
  loop
    v_count := v_count + 1;
    if jsonb_typeof(v_stop)<>'object'
       or coalesce(v_stop->>'address','')=''
       or length(trim(v_stop->>'address'))<2
       or not (v_stop ? 'latitude') or not (v_stop ? 'longitude')
       or (v_stop->>'latitude')::double precision not between -90 and 90
       or (v_stop->>'longitude')::double precision not between -180 and 180 then
      raise exception 'Проверь адреса промежуточных остановок';
    end if;
  end loop;

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text,0));
  select * into v_order from public.orders
    where passenger_id=v_uid and status in ('new','accepted','arrived','in_progress')
    limit 1 for update;
  if found then return v_order; end if;

  select * into v_quote from public.price_quotes
    where id=p_price_quote_id and passenger_id=v_uid for update;
  if not found or v_quote.consumed_at is not null or v_quote.expires_at<=now() then
    raise exception 'Расчёт цены истёк или уже использован';
  end if;
  if v_quote.pickup_lat is null or v_quote.pickup_lng is null
     or v_quote.destination_lat is null or v_quote.destination_lng is null
     or abs(v_quote.pickup_lat-p_pickup_lat)>0.00001
     or abs(v_quote.pickup_lng-p_pickup_lng)>0.00001
     or abs(v_quote.destination_lat-p_destination_lat)>0.00001
     or abs(v_quote.destination_lng-p_destination_lng)>0.00001 then
    raise exception 'Маршрут не совпадает с расчётом цены';
  end if;
  if coalesce(v_quote.breakdown->'route_stops','[]'::jsonb) is distinct from p_route_stops then
    raise exception 'Промежуточные остановки изменились после расчёта цены. Построй маршрут заново';
  end if;

  insert into public.orders(
    passenger_id,driver_id,pickup_address,destination_address,
    pickup_lat,pickup_lng,destination_lat,destination_lng,
    route_stops,tariff_id,estimated_price_rub,payment_method,
    service_type,price_quote_id,status,scheduled_at
  ) values (
    v_uid,null,trim(p_pickup_address),trim(p_destination_address),
    p_pickup_lat,p_pickup_lng,p_destination_lat,p_destination_lng,
    p_route_stops,v_quote.tariff_id,v_quote.amount_rub,
    case when p_payment_method='transfer_to_driver' then 'transfer_to_driver' else 'cash' end,
    case when v_quote.tariff_id='comfort_plus' then 'courier' else 'ride' end,
    v_quote.id,'new',p_scheduled_at
  ) returning * into v_order;

  insert into public.order_contact_details(order_id, passenger_id, phone, created_at)
  values (v_order.id, v_uid, v_passenger_phone, v_order.created_at)
  on conflict (order_id) do update set passenger_id=excluded.passenger_id, phone=excluded.phone;

  return v_order;
end;
$function$;



revoke all on function public.ladygo_create_order_from_quote(text,text,double precision,double precision,double precision,double precision,text,uuid,text,jsonb,timestamptz) from public,anon;
grant execute on function public.ladygo_create_order_from_quote(text,text,double precision,double precision,double precision,double precision,text,uuid,text,jsonb,timestamptz) to authenticated;

create or replace function public.ladygo_get_available_preorders()
returns setof jsonb language plpgsql stable security definer set search_path=''
as $function$
begin
  if auth.uid() is null or not exists(
    select 1 from public.profiles p join public.driver_applications da on da.user_id=p.id and da.status='approved'
    join public.driver_profiles dp on dp.driver_id=p.id where p.id=auth.uid() and p.role='driver'
  ) then raise exception 'Only verified drivers can browse preorders'; end if;
  return query select jsonb_build_object(
    'id',o.id,'pickup_address',o.pickup_address,'destination_address',o.destination_address,
    'pickup_lat',o.pickup_lat,'pickup_lng',o.pickup_lng,'destination_lat',o.destination_lat,'destination_lng',o.destination_lng,
    'route_stops',o.route_stops,'scheduled_at',o.scheduled_at,'tariff_id',o.tariff_id,'payment_method',o.payment_method,
    'estimated_price_rub',coalesce(o.price_rub,o.estimated_price_rub),'price_rub',coalesce(o.price_rub,o.estimated_price_rub),
    'status',o.status,'created_at',o.created_at,'driver_id',o.driver_id
  ) from public.orders o
  where o.status='new' and o.driver_id is null
    and o.scheduled_at between now()+interval '30 minutes' and now()+interval '3 days'
    and not exists(select 1 from public.orders a where a.driver_id=auth.uid() and a.status in ('accepted','arrived','in_progress'))
    and not exists(select 1 from public.orders r where r.driver_id=auth.uid() and r.status='new' and r.scheduled_at is not null)
  order by o.scheduled_at asc limit 100;
end;$function$;
revoke all on function public.ladygo_get_available_preorders() from public,anon;
grant execute on function public.ladygo_get_available_preorders() to authenticated;

create or replace function public.ladygo_reserve_preorder(p_order_id uuid)
returns public.orders language plpgsql security definer set search_path='public','pg_temp'
as $function$
declare v_order public.orders%rowtype;
begin
  if auth.uid() is null or not exists(
    select 1 from public.profiles p join public.driver_applications da on da.user_id=p.id and da.status='approved'
    join public.driver_profiles dp on dp.driver_id=p.id where p.id=auth.uid() and p.role='driver'
  ) then raise exception 'Только проверенный водитель может бронировать предзаказ'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
  if exists(select 1 from public.orders where driver_id=auth.uid() and status in ('accepted','arrived','in_progress'))
     or exists(select 1 from public.orders where driver_id=auth.uid() and status='new' and scheduled_at is not null) then
    raise exception 'У вас уже есть активная поездка или забронированный предзаказ'; end if;
  update public.orders set driver_id=auth.uid() where id=p_order_id and status='new' and driver_id is null
    and scheduled_at between now()+interval '30 minutes' and now()+interval '3 days' returning * into v_order;
  if not found then raise exception 'Этот предзаказ уже забронирован или недоступен'; end if;
  return v_order;
end;$function$;
revoke all on function public.ladygo_reserve_preorder(uuid) from public,anon;
grant execute on function public.ladygo_reserve_preorder(uuid) to authenticated;

create or replace function public.ladygo_release_preorder(p_order_id uuid)
returns boolean language plpgsql security definer set search_path='public','pg_temp'
as $function$
declare v_count integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.orders set driver_id=null where id=p_order_id and driver_id=auth.uid() and status='new'
    and scheduled_at>now()+interval '15 minutes';
  get diagnostics v_count=row_count;
  if v_count=0 then raise exception 'Бронь уже нельзя отменить через приложение'; end if;
  return true;
end;$function$;
revoke all on function public.ladygo_release_preorder(uuid) from public,anon;
grant execute on function public.ladygo_release_preorder(uuid) to authenticated;

create or replace function public.ladygo_start_preorder(p_order_id uuid)
returns public.orders language plpgsql security definer set search_path='public','pg_temp'
as $function$
declare v_order public.orders%rowtype;
begin
  if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and role='driver') then
    raise exception 'Только водитель может начать предзаказ'; end if;
  update public.orders set status='accepted' where id=p_order_id and driver_id=auth.uid() and status='new'
    and scheduled_at between now()-interval '15 minutes' and now()+interval '60 minutes' returning * into v_order;
  if not found then raise exception 'Начать поездку можно за час до времени подачи или в течение 15 минут после него'; end if;
  return v_order;
end;$function$;
revoke all on function public.ladygo_start_preorder(uuid) from public,anon;
grant execute on function public.ladygo_start_preorder(uuid) to authenticated;


-- Show the locked fare only to the driver who owns a scheduled reservation.
create or replace function public.ladygo_get_driver_orders()
returns setof jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    join public.driver_applications da on da.user_id = p.id and da.status = 'approved'
    join public.driver_profiles dp on dp.driver_id = p.id
    where p.id = auth.uid() and p.role = 'driver'
  ) then
    raise exception 'Only verified drivers can read driver trip data';
  end if;

  return query
  select jsonb_build_object(
    'id', o.id,
    'driver_id', o.driver_id,
    'pickup_address', o.pickup_address,
    'destination_address', o.destination_address,
    'pickup_lat', o.pickup_lat,
    'pickup_lng', o.pickup_lng,
    'destination_lat', o.destination_lat,
    'destination_lng', o.destination_lng,
    'route_stops', o.route_stops,
    'requested_for', o.requested_for,
    'notes', o.notes,
    'status', o.status,
    'created_at', o.created_at,
    'arrived_at', o.arrived_at,
    'started_at', o.started_at,
    'completed_at', o.completed_at,
    'cancelled_at', o.cancelled_at,
    'cancellation_reason', o.cancellation_reason,
    'tariff_id', o.tariff_id,
    'payment_method', o.payment_method,
    'scheduled_at', o.scheduled_at,
    'stops', o.stops,
    'service_type', o.service_type,
    'door_to_door', o.door_to_door,
    'price_rub', case when o.driver_id = auth.uid()
      and o.status in ('accepted','arrived','in_progress','completed') then coalesce(o.price_rub,o.estimated_price_rub)
      else null end,
    'estimated_price_rub', case when o.driver_id = auth.uid() and o.status='new' and o.scheduled_at is not null then coalesce(o.price_rub,o.estimated_price_rub) else null end,
    'offer_id', offer.id,
    'offer_expires_at', offer.expires_at
  )
  from public.orders o
  left join lateral (
    select oo.id, oo.expires_at
    from public.order_offers oo
    where oo.order_id = o.id and oo.driver_id = auth.uid()
      and oo.status = 'pending' and oo.expires_at > now()
    order by oo.offered_at desc limit 1
  ) offer on true
  where o.driver_id = auth.uid()
     or (o.driver_id is null and o.status = 'new' and offer.id is not null)
  order by o.created_at desc
  limit 50;
end;
$function$;
