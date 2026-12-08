begin;

-- Add covering indexes for foreign keys identified by the Supabase advisor.
create index if not exists idx_city_tariff_configs_updated_by on public.city_tariff_configs(updated_by);
create index if not exists idx_contact_shares_driver_id on public.contact_shares(driver_id);
create index if not exists idx_contact_shares_passenger_id on public.contact_shares(passenger_id);
create index if not exists idx_demo_orders_user_id on public.demo_orders(user_id);
create index if not exists idx_driver_freezes_created_by on public.driver_freezes(created_by);
create index if not exists idx_driver_freezes_lifted_by on public.driver_freezes(lifted_by);
create index if not exists idx_intercity_route_prices_to_city_id on public.intercity_route_prices(to_city_id);
create index if not exists idx_intercity_route_prices_updated_by on public.intercity_route_prices(updated_by);
create index if not exists idx_order_events_actor_id on public.order_events(actor_id);
create index if not exists idx_orders_price_quote_id on public.orders(price_quote_id);
create index if not exists idx_price_quotes_passenger_id on public.price_quotes(passenger_id);
create index if not exists idx_service_cities_updated_by on public.service_cities(updated_by);
create index if not exists idx_trip_tracks_actor_id on public.trip_tracks(actor_id);

-- Keep the constraint-backed unique index and remove its exact duplicate.
drop index if exists public.city_tariff_configs_city_tariff_uidx;

-- Avoid evaluating auth.uid() once per row in these policies.
drop policy if exists "fixed_route_prices_admin_delete" on public.fixed_route_prices;
create policy "fixed_route_prices_admin_delete"
on public.fixed_route_prices for delete to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid()) and p.role = 'admin'
));

drop policy if exists "fixed_route_prices_admin_insert" on public.fixed_route_prices;
create policy "fixed_route_prices_admin_insert"
on public.fixed_route_prices for insert to authenticated
with check (exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid()) and p.role = 'admin'
));

drop policy if exists "fixed_route_prices_admin_update" on public.fixed_route_prices;
create policy "fixed_route_prices_admin_update"
on public.fixed_route_prices for update to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid()) and p.role = 'admin'
))
with check (exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid()) and p.role = 'admin'
));

drop policy if exists "active trip participants read contact lease" on public.contact_shares;
create policy "active trip participants read contact lease"
on public.contact_shares for select to authenticated
using (
  (
    (select auth.uid()) = passenger_id
    or (select auth.uid()) = driver_id
  )
  and expires_at > now()
  and exists (
    select 1
    from public.orders o
    where o.id = contact_shares.order_id
      and o.passenger_id = contact_shares.passenger_id
      and o.driver_id = contact_shares.driver_id
      and o.status in ('accepted','arrived','in_progress')
  )
);

commit;
