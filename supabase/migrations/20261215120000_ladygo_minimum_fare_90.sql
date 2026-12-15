-- LadyGo minimum fare correction.
-- Women's tariff starts at 90 RUB; route distance and duration are then
-- charged using the selected city's configured per-km and per-minute rates.
-- Child (+20%) and Delivery (+25%) multipliers remain applied by pricing-service.
begin;

update public.city_tariff_configs
set min_price_rub = 90,
    updated_at = now()
where tariff_id in ('economy','comfort','comfort_plus');

commit;
