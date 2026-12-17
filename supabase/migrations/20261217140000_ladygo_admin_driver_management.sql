-- Admin can remove a driver role without deleting the user's account or trip history.
-- Active trips must be completed/cancelled first to avoid orphaning a passenger.
create or replace function public.ladygo_admin_remove_driver(p_driver_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  target_role text;
begin
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  ) then
    raise exception 'Только администратор может снимать водителей с должности';
  end if;

  if p_driver_id is null or p_driver_id = auth.uid() then
    raise exception 'Некорректный водитель';
  end if;

  select role into target_role
  from public.profiles
  where id = p_driver_id
  for update;

  if not found or target_role <> 'driver' then
    raise exception 'Пользователь не является действующим водителем';
  end if;

  if exists (
    select 1 from public.orders
    where driver_id = p_driver_id
      and status in ('accepted','arrived','in_progress')
  ) then
    raise exception 'Нельзя снять водителя во время активной поездки. Сначала завершите или отмените поездку.';
  end if;

  update public.driver_presence
  set is_online = false, updated_at = now()
  where driver_id = p_driver_id;

  update public.order_offers
  set status = 'cancelled', responded_at = now()
  where driver_id = p_driver_id and status = 'pending';

  update public.profiles
  set role = 'passenger'
  where id = p_driver_id;
  -- Keep driver_profiles, applications, media and orders for audit/history.
end;
$function$;

revoke all on function public.ladygo_admin_remove_driver(uuid) from public, anon;
grant execute on function public.ladygo_admin_remove_driver(uuid) to authenticated;
