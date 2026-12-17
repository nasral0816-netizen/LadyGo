begin;

-- Keep the two-minute free period and set paid waiting to 7 RUB
-- for every active LadyGo city/tariff configuration.
update public.city_tariff_configs
set free_wait_min = 2,
    wait_per_min_rub = 7,
    updated_at = now()
where active = true;

commit;
