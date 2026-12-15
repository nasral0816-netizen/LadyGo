-- LadyGo tariff adjustment 2.0.14.
-- Apply once: customer tariffs +20% (women and child), delivery +25%;
-- Stavropol is premium (+10% vs Kislovodsk), Uchкекен is budget (-15%).

begin;

update public.city_tariff_configs
set min_price_rub = round(min_price_rub * case when tariff_id='comfort_plus' then 1.25 else 1.20 end, 2),
    city_per_km_rub = round(city_per_km_rub * case when tariff_id='comfort_plus' then 1.25 else 1.20 end, 2),
    city_per_min_rub = round(city_per_min_rub * case when tariff_id='comfort_plus' then 1.25 else 1.20 end, 2),
    out_per_km_rub = round(out_per_km_rub * case when tariff_id='comfort_plus' then 1.25 else 1.20 end, 2),
    out_per_min_rub = round(out_per_min_rub * case when tariff_id='comfort_plus' then 1.25 else 1.20 end, 2),
    wait_per_min_rub = round(wait_per_min_rub * case when tariff_id='comfort_plus' then 1.25 else 1.20 end, 2),
    child_surcharge_rub = round(child_surcharge_rub * case when tariff_id='comfort_plus' then 1.25 else 1.20 end, 2),
    delivery_surcharge_rub = round(delivery_surcharge_rub * case when tariff_id='comfort_plus' then 1.25 else 1.20 end, 2),
    updated_at = now()
where tariff_id in ('economy','comfort','comfort_plus');

update public.intercity_route_prices
set fixed_price_rub = round(fixed_price_rub * case when tariff_id='comfort_plus' then 1.25 else 1.20 end, 2),
    updated_at = now()
where tariff_id in ('economy','comfort','comfort_plus');

update public.city_tariff_configs s
set min_price_rub = round(k.min_price_rub * 1.10, 2),
    city_per_km_rub = round(k.city_per_km_rub * 1.10, 2),
    city_per_min_rub = round(k.city_per_min_rub * 1.10, 2),
    out_per_km_rub = round(k.out_per_km_rub * 1.10, 2),
    out_per_min_rub = round(k.out_per_min_rub * 1.10, 2),
    wait_per_min_rub = round(k.wait_per_min_rub * 1.10, 2),
    child_surcharge_rub = round(k.child_surcharge_rub * 1.10, 2),
    delivery_surcharge_rub = round(k.delivery_surcharge_rub * 1.10, 2),
    updated_at = now()
from public.city_tariff_configs k
where s.city_id='stavropol' and k.city_id='kislovodsk'
  and s.tariff_id=k.tariff_id
  and s.tariff_id in ('economy','comfort','comfort_plus');

insert into public.service_cities(city_id,city_name,latitude,longitude,radius_km,is_active,updated_at)
values ('uchkeken','Учкекен',43.9455,42.5158,18,true,now())
on conflict (city_id) do update
set city_name=excluded.city_name, latitude=excluded.latitude, longitude=excluded.longitude,
    radius_km=excluded.radius_km, is_active=true, updated_at=now();

insert into public.city_tariff_configs(
  city_id,tariff_id,name,min_price_rub,included_km,included_min,free_wait_min,
  wait_per_min_rub,city_per_km_rub,city_per_min_rub,out_per_km_rub,out_per_min_rub,
  pickup_free_km,pickup_free_min,active,night_multiplier,peak_multiplier,weekend_multiplier,
  surge_multiplier,surge_driver_threshold,child_surcharge_rub,delivery_surcharge_rub,commission_rate_pct,updated_at
)
select 'uchkeken',k.tariff_id,k.name,
  round(k.min_price_rub*0.85,2),k.included_km,k.included_min,k.free_wait_min,
  round(k.wait_per_min_rub*0.85,2),round(k.city_per_km_rub*0.85,2),
  round(k.city_per_min_rub*0.85,2),round(k.out_per_km_rub*0.85,2),
  round(k.out_per_min_rub*0.85,2),k.pickup_free_km,k.pickup_free_min,k.active,
  k.night_multiplier,k.peak_multiplier,k.weekend_multiplier,k.surge_multiplier,
  k.surge_driver_threshold,round(k.child_surcharge_rub*0.85,2),
  round(k.delivery_surcharge_rub*0.85,2),k.commission_rate_pct,now()
from public.city_tariff_configs k
where k.city_id='kislovodsk' and k.tariff_id in ('economy','comfort','comfort_plus')
on conflict (city_id,tariff_id) do update set
  name=excluded.name,min_price_rub=excluded.min_price_rub,included_km=excluded.included_km,
  included_min=excluded.included_min,free_wait_min=excluded.free_wait_min,
  wait_per_min_rub=excluded.wait_per_min_rub,city_per_km_rub=excluded.city_per_km_rub,
  city_per_min_rub=excluded.city_per_min_rub,out_per_km_rub=excluded.out_per_km_rub,
  out_per_min_rub=excluded.out_per_min_rub,pickup_free_km=excluded.pickup_free_km,
  pickup_free_min=excluded.pickup_free_min,active=excluded.active,
  night_multiplier=excluded.night_multiplier,peak_multiplier=excluded.peak_multiplier,
  weekend_multiplier=excluded.weekend_multiplier,surge_multiplier=excluded.surge_multiplier,
  surge_driver_threshold=excluded.surge_driver_threshold,
  child_surcharge_rub=excluded.child_surcharge_rub,
  delivery_surcharge_rub=excluded.delivery_surcharge_rub,
  commission_rate_pct=excluded.commission_rate_pct,updated_at=now();

commit;
