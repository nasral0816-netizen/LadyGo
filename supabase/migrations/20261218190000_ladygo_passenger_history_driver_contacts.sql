create or replace function public.ladygo_get_passenger_trip_driver_contacts(p_order_ids uuid[])
returns table (
  order_id uuid,
  driver_id uuid,
  driver_full_name text,
  driver_phone text,
  vehicle_make text,
  vehicle_model text,
  vehicle_color text,
  vehicle_plate text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $function$
  select
    o.id,
    o.driver_id,
    coalesce(dp.display_name, 'Водитель LadyGo'),
    dp.phone,
    dp.vehicle_make,
    dp.vehicle_model,
    dp.vehicle_color,
    dp.vehicle_plate
  from public.orders o
  left join public.driver_profiles dp on dp.driver_id = o.driver_id
  where (select auth.uid()) is not null
    and o.passenger_id = (select auth.uid())
    and o.driver_id is not null
    and o.id = any(coalesce(p_order_ids, array[]::uuid[]))
    and cardinality(coalesce(p_order_ids, array[]::uuid[])) <= 50
  order by o.created_at desc;
$function$;

revoke all on function public.ladygo_get_passenger_trip_driver_contacts(uuid[]) from public, anon;
grant execute on function public.ladygo_get_passenger_trip_driver_contacts(uuid[]) to authenticated;
