-- Collapse overlapping permissive SELECT policies without broadening access.
-- Split former admin ALL policies into explicit operations so SELECT has one policy.

drop policy if exists "admins manage city tariff configs" on public.city_tariff_configs;
drop policy if exists "Tariff configs readable" on public.city_tariff_configs;
create policy "city tariff configs select" on public.city_tariff_configs
  for select to authenticated using (active = true or public.ladygo_is_admin());
create policy "city tariff configs insert admin" on public.city_tariff_configs
  for insert to authenticated with check (public.ladygo_is_admin());
create policy "city tariff configs update admin" on public.city_tariff_configs
  for update to authenticated using (public.ladygo_is_admin()) with check (public.ladygo_is_admin());
create policy "city tariff configs delete admin" on public.city_tariff_configs
  for delete to authenticated using (public.ladygo_is_admin());

drop policy if exists "admins manage service cities" on public.service_cities;
drop policy if exists "authenticated read active service cities" on public.service_cities;
create policy "service cities select" on public.service_cities
  for select to authenticated using (is_active = true or public.ladygo_is_admin());
create policy "service cities insert admin" on public.service_cities
  for insert to authenticated with check (public.ladygo_is_admin());
create policy "service cities update admin" on public.service_cities
  for update to authenticated using (public.ladygo_is_admin()) with check (public.ladygo_is_admin());
create policy "service cities delete admin" on public.service_cities
  for delete to authenticated using (public.ladygo_is_admin());

drop policy if exists "admins read driver presence" on public.driver_presence;
drop policy if exists "drivers read own presence" on public.driver_presence;
create policy "driver presence select" on public.driver_presence
  for select to authenticated using (public.ladygo_is_admin() or driver_id = (select auth.uid()));

drop policy if exists "drivers read offered and assigned orders" on public.orders;
drop policy if exists "orders select by participant" on public.orders;
create policy "orders select by participant" on public.orders
  for select to authenticated using (
    passenger_id = (select auth.uid())
    or public.ladygo_is_admin()
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'driver'
        and (
          orders.driver_id = (select auth.uid())
          or (
            orders.status = 'new' and orders.driver_id is null
            and exists (
              select 1 from public.order_offers oo
              where oo.order_id = orders.id
                and oo.driver_id = (select auth.uid())
                and oo.status = 'pending'
            )
          )
          or exists (
            select 1 from public.order_offers oo
            where oo.order_id = orders.id
              and oo.driver_id = (select auth.uid())
              and oo.status = 'pending'
              and oo.expires_at > now()
          )
        )
    )
  );

-- Keep passenger access to only driver avatar/vehicle images, not every object in the driver's folder.
drop policy if exists "ladygo driver media read own or active passenger" on storage.objects;
