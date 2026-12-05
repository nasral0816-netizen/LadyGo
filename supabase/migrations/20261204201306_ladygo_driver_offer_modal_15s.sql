create or replace function public.ladygo_dispatch_next_driver(p_order_id uuid)
returns uuid language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $function$
declare v_order public.orders%rowtype; v_driver_id uuid;
begin
  select * into v_order from public.orders where id=p_order_id for update;
  if not found then return null; end if;
  update public.order_offers set status='expired',responded_at=now()
    where order_id=p_order_id and status='pending' and expires_at<=now();
  if v_order.status<>'new' or v_order.driver_id is not null
    or (v_order.scheduled_at is not null and v_order.scheduled_at>now()) then return null; end if;
  if exists(select 1 from public.order_offers where order_id=p_order_id and status='pending' and expires_at>now()) then return null; end if;
  if v_order.pickup_lat is null or v_order.pickup_lng is null then return null; end if;
  select p.id into v_driver_id
  from public.profiles p
  join public.driver_applications da on da.user_id=p.id and da.status='approved'
  join public.driver_profiles dprof on dprof.driver_id=p.id
  join public.driver_presence dp on dp.driver_id=p.id and dp.is_online=true and dp.updated_at>=now()-interval '90 seconds'
  join public.driver_locations dl on dl.driver_id=p.id and dl.updated_at>=now()-interval '90 seconds'
  where p.role='driver'
    and not public.ladygo_driver_is_frozen(p.id)
    and not exists(select 1 from public.order_offers x where x.driver_id=p.id and x.status='pending' and x.expires_at>now())
    and not exists(select 1 from public.orders x where x.driver_id=p.id and x.status in ('accepted','arrived','in_progress'))
    and not exists(select 1 from public.order_offers x where x.order_id=p_order_id and x.driver_id=p.id)
    and 6371.0*acos(least(1.0,greatest(-1.0,
      sin(radians(v_order.pickup_lat))*sin(radians(dl.latitude))
      +cos(radians(v_order.pickup_lat))*cos(radians(dl.latitude))*cos(radians(dl.longitude-v_order.pickup_lng))
    )))<=80
  order by 6371.0*acos(least(1.0,greatest(-1.0,
      sin(radians(v_order.pickup_lat))*sin(radians(dl.latitude))
      +cos(radians(v_order.pickup_lat))*cos(radians(dl.longitude))*cos(radians(dl.longitude-v_order.pickup_lng))
    ))) asc,dp.updated_at desc,p.created_at asc
  limit 1 for update of p skip locked;
  if v_driver_id is null then return null; end if;
  insert into public.order_offers(order_id,driver_id,status,offered_at,expires_at)
    values(p_order_id,v_driver_id,'pending',now(),now()+interval '15 seconds')
    on conflict(order_id,driver_id) do nothing;
  return v_driver_id;
end;
$function$;

create or replace function public.ladygo_decline_order(p_order_id uuid)
returns uuid language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    join public.driver_applications da on da.user_id=p.id and da.status='approved'
    join public.driver_profiles dp on dp.driver_id=p.id
    where p.id=auth.uid() and p.role='driver'
  ) then raise exception 'Only verified drivers can decline offers'; end if;
  update public.order_offers
  set status=case when expires_at<=now() then 'expired' else 'declined' end,
      responded_at=now()
  where order_id=p_order_id and driver_id=auth.uid() and status='pending';
  if not found then raise exception 'Offer is no longer active'; end if;
  return public.ladygo_dispatch_next_driver(p_order_id);
end;
$function$;

create or replace function public.ladygo_driver_heartbeat(
  p_is_online boolean,
  p_latitude double precision default null,
  p_longitude double precision default null,
  p_heading double precision default null
)
returns void language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    join public.driver_applications da on da.user_id=p.id and da.status='approved'
    join public.driver_profiles dp on dp.driver_id=p.id
    where p.id=auth.uid() and p.role='driver'
  ) then raise exception 'Only verified drivers can change availability'; end if;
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
  ) then raise exception 'Valid GPS coordinates are required to go online'; end if;
  if p_is_online then
    insert into public.driver_locations(driver_id,latitude,longitude,heading,updated_at)
    values(auth.uid(),p_latitude,p_longitude,p_heading,now())
    on conflict(driver_id) do update set latitude=excluded.latitude,
      longitude=excluded.longitude,heading=excluded.heading,updated_at=now();
  end if;
  insert into public.driver_presence(driver_id,is_online,updated_at,online_since)
  values(auth.uid(),p_is_online,now(),case when p_is_online then now() else null end)
  on conflict(driver_id) do update set
    online_since=case
      when excluded.is_online and not public.driver_presence.is_online then now()
      when not excluded.is_online then null
      else public.driver_presence.online_since
    end,
    is_online=excluded.is_online,updated_at=now();
end;
$function$;
