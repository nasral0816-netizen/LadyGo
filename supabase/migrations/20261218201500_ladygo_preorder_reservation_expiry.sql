-- Expire abandoned preorder reservations and keep the public board current.
create or replace function public.ladygo_get_available_preorders()
returns setof jsonb language plpgsql volatile security definer set search_path=''
as $function$
begin
  if auth.uid() is null or not exists(
    select 1 from public.profiles p join public.driver_applications da on da.user_id=p.id and da.status='approved'
    join public.driver_profiles dp on dp.driver_id=p.id where p.id=auth.uid() and p.role='driver'
  ) then raise exception 'Only verified drivers can browse preorders'; end if;
  update public.orders set driver_id=null
  where status='new' and driver_id is not null and scheduled_at < now()-interval '15 minutes';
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
    and (not exists(select 1 from public.driver_locations dl where dl.driver_id=auth.uid() and dl.updated_at>now()-interval '24 hours')
      or exists(select 1 from public.driver_locations dl where dl.driver_id=auth.uid() and dl.updated_at>now()-interval '24 hours'
        and 6371.0*acos(least(1.0,greatest(-1.0,sin(radians(o.pickup_lat))*sin(radians(dl.latitude))
          +cos(radians(o.pickup_lat))*cos(radians(dl.latitude))*cos(radians(dl.longitude-o.pickup_lng)))))<=200))
  order by o.scheduled_at asc limit 100;
end;$function$;
revoke all on function public.ladygo_get_available_preorders() from public,anon;
grant execute on function public.ladygo_get_available_preorders() to authenticated;
