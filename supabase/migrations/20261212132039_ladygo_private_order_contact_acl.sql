create index if not exists idx_order_contact_details_passenger_id
  on public.order_contact_details(passenger_id);

create policy order_contact_details_deny_client_access
on public.order_contact_details
for all to anon, authenticated
using (false)
with check (false);
