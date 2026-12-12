drop policy if exists "driver profiles read own admin or active passenger" on public.driver_profiles;
create policy "driver profiles read own admin or active passenger with contact lease"
on public.driver_profiles for select to authenticated
using (
  driver_id = (select auth.uid())
  or public.ladygo_is_admin()
  or exists (
    select 1
    from public.orders o
    join public.contact_shares cs
      on cs.order_id = o.id
     and cs.passenger_id = o.passenger_id
     and cs.driver_id = o.driver_id
     and cs.expires_at > now()
    where o.driver_id = driver_profiles.driver_id
      and o.passenger_id = (select auth.uid())
      and o.status in ('accepted','arrived','in_progress')
  )
);
