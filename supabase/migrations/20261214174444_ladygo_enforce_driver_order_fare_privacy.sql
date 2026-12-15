-- Re-enable database-level isolation for driver order reads after the 2.0.19 client
-- switched to the allowlisted ladygo_get_driver_orders() RPC.
-- This prevents direct PostgREST reads from exposing an unfinished trip fare.
drop policy if exists "drivers cannot directly read order rows" on public.orders;
create policy "drivers cannot directly read order rows"
on public.orders
as restrictive
for select
to authenticated
using (
  not exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'driver'
  )
  or (
    passenger_id = (select auth.uid())
    and driver_id is distinct from (select auth.uid())
  )
);
