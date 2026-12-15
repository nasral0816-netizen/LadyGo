-- Keep existing 2.0.16 driver clients working during the staged rollout.
-- The 2.0.17 client reads driver trips through ladygo_get_driver_orders().
-- Re-enable the pre-existing participant SELECT policy temporarily; apply the
-- restrictive fare-privacy policy only after legacy clients have been upgraded.
drop policy if exists "drivers cannot directly read order rows" on public.orders;
