-- Driver sees the fixed server fare only after accepting the order.
-- The 24-hour earnings counter resets at 00:00 Moscow time;
-- completed trip records remain in history and are never deleted.

create or replace function public.ladygo_get_driver_orders()
returns setof jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not exists (
    select 1
    from public.profiles p
    join public.driver_applications da
      on da.user_id = p.id and da.status = 'approved'
    join public.driver_profiles dp
      on dp.driver_id = p.id
    where p.id = auth.uid()
      and p.role = 'driver'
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
    'price_rub', case when o.driver_id = auth.uid() and o.status in ('accepted', 'arrived', 'in_progress', 'completed') then o.price_rub else null end,
    'offer_id', offer.id,
    'offer_expires_at', offer.expires_at
  )
  from public.orders o
  left join lateral (
    select oo.id, oo.expires_at
    from public.order_offers oo
    where oo.order_id = o.id
      and oo.driver_id = auth.uid()
      and oo.status = 'pending'
      and oo.expires_at > now()
    order by oo.offered_at desc
    limit 1
  ) offer on true
  where o.driver_id = auth.uid()
     or (o.driver_id is null and o.status = 'new' and offer.id is not null)
  order by o.created_at desc
  limit 50;
end;
$function$;

revoke all on function public.ladygo_get_driver_orders() from public, anon;
grant execute on function public.ladygo_get_driver_orders() to authenticated;

drop function if exists public.ladygo_accept_order(uuid, numeric);

create function public.ladygo_accept_order(
  p_order_id uuid,
  p_price numeric default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.orders%rowtype;
  v_offer public.order_offers%rowtype;
  v_price numeric(10,2);
begin
  if auth.uid() is null or not exists (
    select 1
    from public.profiles p
    join public.driver_applications da
      on da.user_id = p.id and da.status = 'approved'
    join public.driver_profiles dp
      on dp.driver_id = p.id
    where p.id = auth.uid()
      and p.role = 'driver'
  ) then
    raise exception 'Only verified drivers can accept orders';
  end if;

  perform 1
  from public.profiles p
  where p.id = auth.uid()
  for update;

  if public.ladygo_driver_is_frozen(auth.uid()) then
    raise exception 'Водитель заморожен и не может принимать заказы.';
  end if;

  if exists (
    select 1 from public.orders x
    where x.passenger_id = auth.uid()
      and x.status in ('new', 'accepted', 'arrived', 'in_progress')
  ) then
    raise exception 'У вас уже есть активный пассажирский заказ. Завершите его, прежде чем принимать новый.';
  end if;

  if exists (
    select 1 from public.orders x
    where x.driver_id = auth.uid()
      and x.status in ('accepted', 'arrived', 'in_progress')
  ) then
    raise exception 'У вас уже есть активная поездка водителя. Завершите её, прежде чем принимать следующий заказ.';
  end if;

  if exists (
    select 1 from public.order_offers x
    where x.driver_id = auth.uid()
      and x.order_id <> p_order_id
      and x.status = 'pending'
      and x.expires_at > now()
  ) then
    raise exception 'У вас уже есть другое активное предложение. Сначала ответьте на него.';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found or v_order.status <> 'new' or v_order.driver_id is not null then
    raise exception 'This order is no longer available';
  end if;

  select * into v_offer
  from public.order_offers
  where order_id = p_order_id
    and driver_id = auth.uid()
    and status = 'pending'
    and expires_at > now()
  for update;

  if not found then
    raise exception 'Your offer has expired';
  end if;

  v_price := coalesce(v_order.estimated_price_rub, v_order.price_rub);
  if v_price is null or v_price <= 0 then
    raise exception 'Server-quoted order price is missing';
  end if;

  if p_price is not null and abs(p_price - v_price) > 0.01 then
    raise exception 'Driver cannot change the quoted order price';
  end if;

  update public.order_offers
  set status = 'accepted', responded_at = now()
  where id = v_offer.id;

  update public.order_offers
  set status = 'cancelled', responded_at = now()
  where order_id = p_order_id
    and id <> v_offer.id
    and status = 'pending';

  update public.orders
  set driver_id = auth.uid(), status = 'accepted', price_rub = v_price
  where id = p_order_id
  returning * into v_order;

  insert into public.contact_shares(order_id, passenger_id, driver_id, expires_at)
  values (v_order.id, v_order.passenger_id, auth.uid(), now() + interval '4 hours')
  on conflict (order_id) do update
    set passenger_id = excluded.passenger_id,
        driver_id = excluded.driver_id,
        expires_at = excluded.expires_at;

  return jsonb_build_object(
    'id', v_order.id,
    'driver_id', v_order.driver_id,
    'pickup_address', v_order.pickup_address,
    'destination_address', v_order.destination_address,
    'pickup_lat', v_order.pickup_lat,
    'pickup_lng', v_order.pickup_lng,
    'destination_lat', v_order.destination_lat,
    'destination_lng', v_order.destination_lng,
    'status', v_order.status,
    'price_rub', v_order.price_rub,
    'created_at', v_order.created_at,
    'tariff_id', v_order.tariff_id
  );
end;
$function$;

revoke all on function public.ladygo_accept_order(uuid, numeric) from public, anon;
grant execute on function public.ladygo_accept_order(uuid, numeric) to authenticated;

create or replace function public.ladygo_get_driver_earnings()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_period_start timestamptz;
  v_reset_at timestamptz;
  v_amount numeric(12,2);
begin
  if auth.uid() is null or not exists (
    select 1
    from public.profiles p
    join public.driver_applications da
      on da.user_id = p.id and da.status = 'approved'
    join public.driver_profiles dp
      on dp.driver_id = p.id
    where p.id = auth.uid()
      and p.role = 'driver'
  ) then
    raise exception 'Only verified drivers can read driver earnings';
  end if;

  -- Two fixed 12-hour earning periods per day, aligned to Moscow time (UTC+03).
  v_period_start := date_bin(interval '24 hours', now(), timestamptz '2000-01-01 00:00:00+03');
  v_reset_at := v_period_start + interval '24 hours';

  select coalesce(sum(o.price_rub), 0)::numeric(12,2)
    into v_amount
  from public.orders o
  where o.driver_id = auth.uid()
    and o.status = 'completed'
    and o.completed_at >= v_period_start
    and o.completed_at < v_reset_at;

  return jsonb_build_object('amount_rub', v_amount, 'period_started_at', v_period_start, 'reset_at', v_reset_at);
end;
$function$;

revoke all on function public.ladygo_get_driver_earnings() from public, anon;
grant execute on function public.ladygo_get_driver_earnings() to authenticated;
