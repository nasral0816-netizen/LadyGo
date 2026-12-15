-- Retry unassigned, immediately available orders when a verified driver comes online
-- or returns after a stale heartbeat. This closes the gap where an order's INSERT
-- trigger ran while no driver had a fresh location and no later dispatch was scheduled.
create or replace function public.ladygo_driver_heartbeat(
  p_is_online boolean,
  p_latitude double precision default null,
  p_longitude double precision default null,
  p_heading double precision default null
)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_presence_is_online boolean;
  v_presence_updated_at timestamptz;
  v_has_presence boolean := false;
  v_should_dispatch boolean := false;
  v_order_id uuid;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    join public.driver_applications da on da.user_id=p.id and da.status='approved'
    join public.driver_profiles dp on dp.driver_id=p.id
    where p.id=auth.uid() and p.role='driver'
  ) then
    raise exception 'Only verified drivers can change availability';
  end if;

  if p_is_online and public.ladygo_driver_is_frozen(auth.uid()) then
    raise exception 'Водитель временно заморожен администратором и не может выйти на линию.';
  end if;

  if not p_is_online and exists (
    select 1 from public.orders
    where driver_id=auth.uid() and status in ('accepted','arrived','in_progress')
  ) then
    raise exception 'Нельзя завершить смену во время активной поездки. Сначала завершите поездку.';
  end if;

  if p_is_online and (
    p_latitude is null or p_longitude is null
    or p_latitude not between -90 and 90 or p_longitude not between -180 and 180
  ) then
    raise exception 'Valid GPS coordinates are required to go online';
  end if;

  if p_is_online then
    select is_online, updated_at
      into v_presence_is_online, v_presence_updated_at
    from public.driver_presence
    where driver_id=auth.uid()
    for update;
    v_has_presence := found;
    v_should_dispatch := not v_has_presence
      or not coalesce(v_presence_is_online, false)
      or v_presence_updated_at is null
      or v_presence_updated_at < now() - interval '90 seconds';

    insert into public.driver_locations(driver_id,latitude,longitude,heading,updated_at)
    values(auth.uid(),p_latitude,p_longitude,p_heading,now())
    on conflict(driver_id) do update set
      latitude=excluded.latitude,
      longitude=excluded.longitude,
      heading=excluded.heading,
      updated_at=now();
  end if;

  insert into public.driver_presence(driver_id,is_online,updated_at,online_since)
  values(auth.uid(),p_is_online,now(),case when p_is_online then now() else null end)
  on conflict(driver_id) do update set
    online_since=case
      when excluded.is_online and not public.driver_presence.is_online then now()
      when not excluded.is_online then null
      else public.driver_presence.online_since
    end,
    is_online=excluded.is_online,
    updated_at=now();

  if p_is_online and v_should_dispatch then
    for v_order_id in
      select o.id
      from public.orders o
      where o.status='new'
        and o.driver_id is null
        and (o.scheduled_at is null or o.scheduled_at <= now())
        and o.pickup_lat is not null
        and o.pickup_lng is not null
      order by o.created_at asc
      limit 100
    loop
      perform public.ladygo_dispatch_next_driver(v_order_id);
    end loop;
  end if;
end;
$function$;
