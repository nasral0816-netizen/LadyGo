-- Keep unfinished fares inaccessible to driver clients at the database/API layer.
-- Driver trip data is exposed only through an allowlisted RPC; completed fares become visible after completion.

-- Driver accounts must not be able to reconstruct an unfinished fare from public tariff tables.
drop policy if exists "drivers cannot read city tariff prices" on public.city_tariff_configs;
create policy "drivers cannot read city tariff prices"
on public.city_tariff_configs
as restrictive
for select
to authenticated
using (
  not exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'driver'
  )
);

create or replace function public.ladygo_driver_has_active_assignment()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.orders o
    where o.driver_id = auth.uid()
      and o.status in ('accepted', 'arrived', 'in_progress')
  )
  or exists (
    select 1
    from public.order_offers oo
    where oo.driver_id = auth.uid()
      and oo.status = 'pending'
      and oo.expires_at > now()
  );
$function$;

revoke all on function public.ladygo_driver_has_active_assignment() from public, anon;
grant execute on function public.ladygo_driver_has_active_assignment() to authenticated;

drop policy if exists "drivers cannot read active assignment quotes" on public.price_quotes;
create policy "drivers cannot read active assignment quotes"
on public.price_quotes
as restrictive
for select
to authenticated
using (
  not exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'driver'
  )
  or not public.ladygo_driver_has_active_assignment()
);

drop policy if exists "drivers cannot read fixed route prices" on public.fixed_route_prices;
create policy "drivers cannot read fixed route prices"
on public.fixed_route_prices
as restrictive
for select
to authenticated
using (
  not exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'driver'
  )
);

drop policy if exists "drivers cannot read legacy tariff prices" on public.tariff_rates;
create policy "drivers cannot read legacy tariff prices"
on public.tariff_rates
as restrictive
for select
to authenticated
using (
  not exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'driver'
  )
);

drop policy if exists "drivers cannot directly read order rows" on public.orders;
create policy "drivers cannot directly read order rows"
on public.orders
as restrictive
for select
to authenticated
using (
  not exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'driver'
  )
  or (
    passenger_id = (select auth.uid())
    and driver_id is distinct from (select auth.uid())
  )
);

drop policy if exists "drivers cannot directly update order rows" on public.orders;
create policy "drivers cannot directly update order rows"
on public.orders
as restrictive
for update
to authenticated
using (
  not exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'driver'
  )
)
with check (
  not exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'driver'
  )
);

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
    'price_rub', case when o.status = 'completed' then o.price_rub else null end,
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

-- Preserve the existing RPC signature for installed clients, but never return an order row
-- containing fare fields while the trip is unfinished. The server still owns the quote.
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
    'created_at', v_order.created_at,
    'tariff_id', v_order.tariff_id
  );
end;
$function$;

revoke all on function public.ladygo_accept_order(uuid, numeric) from public, anon;
grant execute on function public.ladygo_accept_order(uuid, numeric) to authenticated;

-- A driver may receive the final amount only in the response that confirms completion.
drop function if exists public.ladygo_update_trip_status(uuid, text);
create function public.ladygo_update_trip_status(
  p_order_id uuid,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.orders%rowtype;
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
    raise exception 'Only verified drivers can update trip status';
  end if;

  if p_status not in ('arrived', 'in_progress', 'completed', 'cancelled') then
    raise exception 'Unsupported trip status';
  end if;

  update public.orders
  set status = p_status,
      arrived_at = case when p_status = 'arrived' then coalesce(arrived_at, now()) else arrived_at end,
      started_at = case when p_status = 'in_progress' then coalesce(started_at, now()) else started_at end,
      completed_at = case when p_status = 'completed' then coalesce(completed_at, now()) else completed_at end,
      cancelled_at = case when p_status = 'cancelled' then coalesce(cancelled_at, now()) else cancelled_at end
  where id = p_order_id
    and driver_id = auth.uid()
    and (
      (status = 'accepted' and p_status in ('arrived', 'cancelled'))
      or (status = 'arrived' and p_status in ('in_progress', 'cancelled'))
      or (status = 'in_progress' and p_status in ('completed', 'cancelled'))
    )
  returning * into v_order;

  if not found then
    raise exception 'Trip status cannot be changed';
  end if;

  if p_status = 'cancelled' then
    update public.order_offers
    set status = 'cancelled', responded_at = now()
    where order_id = p_order_id and status = 'pending';
  end if;

  return jsonb_build_object(
    'id', v_order.id,
    'driver_id', v_order.driver_id,
    'pickup_address', v_order.pickup_address,
    'destination_address', v_order.destination_address,
    'status', v_order.status,
    'completed_at', v_order.completed_at,
    'price_rub', case when v_order.status = 'completed' then v_order.price_rub else null end
  );
end;
$function$;

revoke all on function public.ladygo_update_trip_status(uuid, text) from public, anon;
grant execute on function public.ladygo_update_trip_status(uuid, text) to authenticated;

-- Passenger notifications do not need to include the fare; this also prevents
-- accidental disclosure if one account is both passenger and driver.
create or replace function public.ladygo_notify_order_change()
returns trigger
language plpgsql
security definer
set search_path = 'public', 'pg_temp'
as $function$
declare
  v_title text;
  v_body text;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  v_title := case new.status
    when 'accepted' then 'Водитель принял заказ'
    when 'arrived' then 'Водитель прибыл'
    when 'in_progress' then 'Поездка началась'
    when 'completed' then 'Поездка завершена'
    when 'cancelled' then 'Заказ отменён'
    when 'declined' then 'Заявка отклонена'
    else 'Обновление поездки'
  end;

  v_body := case new.status
    when 'accepted' then 'Водитель назначен. Откройте приложение, чтобы увидеть актуальную поездку.'
    when 'arrived' then 'Водитель ожидает у места подачи.'
    when 'in_progress' then 'Поездка началась.'
    when 'completed' then 'Спасибо, что выбрали LadyGo.'
    when 'cancelled' then 'Поездка отменена. Статус и согласованная сумма сохранены в истории.'
    when 'declined' then 'Водитель не смог принять заявку.'
    else 'Статус вашей поездки изменился.'
  end;

  insert into public.notifications(user_id, order_id, kind, title, body)
  values (new.passenger_id, new.id, new.status, v_title, v_body);

  if new.driver_id is not null and new.driver_id is distinct from old.driver_id then
    insert into public.notifications(user_id, order_id, kind, title, body)
    values (new.driver_id, new.id, 'assigned', 'Новый заказ назначен вам', 'Откройте LadyGo, чтобы посмотреть детали.');
  elsif new.status = 'cancelled' and new.driver_id is not null then
    insert into public.notifications(user_id, order_id, kind, title, body)
    values (
      new.driver_id,
      new.id,
      'cancelled',
      'Поездка отменена',
      case
        when old.status = 'in_progress' then 'Поездка остановлена во время выполнения.'
        else 'Пассажир отменил поездку до её начала.'
      end
    );
  end if;

  return new;
end;
$function$;

-- These participant policies previously used direct SELECTs from public.orders.
-- Since drivers no longer have direct order-row visibility, use a narrow boolean
-- SECURITY DEFINER helper so chat, tracks, contact leases and audit history keep working.
create or replace function public.ladygo_is_order_participant(
  p_order_id uuid,
  p_active_only boolean default false
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.orders o
    where o.id = p_order_id
      and (o.passenger_id = auth.uid() or o.driver_id = auth.uid())
      and (
        not p_active_only
        or o.status in ('accepted', 'arrived', 'in_progress')
      )
  );
$function$;

revoke all on function public.ladygo_is_order_participant(uuid, boolean) from public, anon;
grant execute on function public.ladygo_is_order_participant(uuid, boolean) to authenticated;

drop policy if exists "active trip participants read contact lease" on public.contact_shares;
create policy "active trip participants read contact lease"
on public.contact_shares
for select
to authenticated
using (
  ((select auth.uid()) = passenger_id or (select auth.uid()) = driver_id)
  and expires_at > now()
  and public.ladygo_is_order_participant(order_id, true)
);

drop policy if exists "participants and admins read order events" on public.order_events;
create policy "participants and admins read order events"
on public.order_events
for select
to authenticated
using (
  ladygo_is_admin()
  or public.ladygo_is_order_participant(order_id, false)
);

drop policy if exists "Trip participants can read messages" on public.trip_messages;
create policy "Trip participants can read messages"
on public.trip_messages
for select
to authenticated
using (public.ladygo_is_order_participant(order_id, false));

drop policy if exists "Trip participants can send messages" on public.trip_messages;
create policy "Trip participants can send messages"
on public.trip_messages
for insert
to authenticated
with check (
  sender_id = (select auth.uid())
  and public.ladygo_is_order_participant(order_id, true)
);

drop policy if exists "trip participants read tracks" on public.trip_tracks;
create policy "trip participants read tracks"
on public.trip_tracks
for select
to authenticated
using (
  public.ladygo_is_order_participant(order_id, false)
  or ladygo_is_admin()
);

drop policy if exists "passengers rate own completed trips" on public.order_ratings;
create policy "passengers rate own completed trips"
on public.order_ratings
for insert
to authenticated
with check (
  passenger_id = (select auth.uid())
  and public.ladygo_is_order_participant(order_id, false)
  and exists (
    select 1
    from public.orders o
    where o.id = order_ratings.order_id
      and o.passenger_id = (select auth.uid())
      and o.driver_id = order_ratings.driver_id
      and o.status = 'completed'
  )
);

-- A driver with a pending offer or an assigned active trip cannot create a
-- simultaneous passenger order, including through a direct RPC or a stale quote token.
create or replace function public.ladygo_prevent_driver_second_active_trip()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  perform 1
  from public.profiles p
  where p.id = new.passenger_id
    and p.role = 'driver'
  for update;

  if exists (
    select 1
    from public.profiles p
    where p.id = new.passenger_id
      and p.role = 'driver'
      and (
        exists (
          select 1
          from public.orders o
          where o.driver_id = new.passenger_id
            and o.status in ('accepted', 'arrived', 'in_progress')
        )
        or exists (
          select 1
          from public.order_offers oo
          where oo.driver_id = new.passenger_id
            and oo.status = 'pending'
            and oo.expires_at > now()
        )
      )
  ) then
    raise exception 'У вас уже есть активное назначение водителя. Завершите текущую поездку, прежде чем создавать новый заказ.';
  end if;

  return new;
end;
$function$;

drop trigger if exists orders_prevent_driver_second_active_trip on public.orders;
create trigger orders_prevent_driver_second_active_trip
before insert on public.orders
for each row
execute function public.ladygo_prevent_driver_second_active_trip();
-- Do not dispatch to a driver who is simultaneously a passenger on an active trip.
create or replace function public.ladygo_dispatch_next_driver(p_order_id uuid)
returns uuid
language plpgsql
security definer
set search_path = 'public', 'pg_temp'
as $function$
declare
  v_order public.orders%rowtype;
  v_driver_id uuid;
begin
  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then return null; end if;

  update public.order_offers
  set status = 'expired', responded_at = now()
  where order_id = p_order_id and status = 'pending' and expires_at <= now();

  if v_order.status <> 'new' or v_order.driver_id is not null
     or (v_order.scheduled_at is not null and v_order.scheduled_at > now()) then
    return null;
  end if;

  if exists (
    select 1 from public.order_offers
    where order_id = p_order_id and status = 'pending' and expires_at > now()
  ) then
    return null;
  end if;

  if v_order.pickup_lat is null or v_order.pickup_lng is null then return null; end if;

  select p.id into v_driver_id
  from public.profiles p
  join public.driver_applications da on da.user_id = p.id and da.status = 'approved'
  join public.driver_profiles dprof on dprof.driver_id = p.id
  join public.driver_presence dp on dp.driver_id = p.id and dp.is_online = true and dp.updated_at >= now() - interval '90 seconds'
  join public.driver_locations dl on dl.driver_id = p.id and dl.updated_at >= now() - interval '90 seconds'
  where p.role = 'driver'
    and not public.ladygo_driver_is_frozen(p.id)
    and not exists (
      select 1 from public.order_offers x
      where x.driver_id = p.id and x.status = 'pending' and x.expires_at > now()
    )
    and not exists (
      select 1 from public.orders x
      where x.driver_id = p.id and x.status in ('accepted', 'arrived', 'in_progress')
    )
    and not exists (
      select 1 from public.orders x
      where x.passenger_id = p.id and x.status in ('new', 'accepted', 'arrived', 'in_progress')
    )
    and not exists (
      select 1 from public.order_offers x
      where x.order_id = p_order_id and x.driver_id = p.id
    )
    and 6371.0 * acos(least(1.0, greatest(-1.0,
      sin(radians(v_order.pickup_lat)) * sin(radians(dl.latitude))
      + cos(radians(v_order.pickup_lat)) * cos(radians(dl.latitude)) * cos(radians(dl.longitude - v_order.pickup_lng))
    ))) <= 80
  order by 6371.0 * acos(least(1.0, greatest(-1.0,
      sin(radians(v_order.pickup_lat)) * sin(radians(dl.latitude))
      + cos(radians(v_order.pickup_lat)) * cos(radians(dl.latitude)) * cos(radians(dl.longitude - v_order.pickup_lng))
    ))) asc, dp.updated_at desc, p.created_at asc
  limit 1
  for update of p skip locked;

  if v_driver_id is null then return null; end if;

  insert into public.order_offers(order_id, driver_id, status, offered_at, expires_at)
  values (p_order_id, v_driver_id, 'pending', now(), now() + interval '30 seconds')
  on conflict (order_id, driver_id) do nothing;

  return v_driver_id;
end;
$function$;
