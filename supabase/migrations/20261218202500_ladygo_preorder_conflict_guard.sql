-- A driver cannot lock a future trip while a short-lived live offer is awaiting a response.
create or replace function public.ladygo_reserve_preorder(p_order_id uuid)
returns public.orders language plpgsql security definer set search_path='public','pg_temp'
as $function$
declare v_order public.orders%rowtype;
begin
  if auth.uid() is null or not exists(
    select 1 from public.profiles p join public.driver_applications da on da.user_id=p.id and da.status='approved'
    join public.driver_profiles dp on dp.driver_id=p.id where p.id=auth.uid() and p.role='driver'
  ) then raise exception 'Только проверенный водитель может бронировать предзаказ'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
  if exists(select 1 from public.order_offers oo where oo.driver_id=auth.uid() and oo.status='pending' and oo.expires_at>now()) then
    raise exception 'Сначала примите или отклоните поступивший заказ'; end if;
  if exists(select 1 from public.orders where driver_id=auth.uid() and status in ('accepted','arrived','in_progress'))
     or exists(select 1 from public.orders where driver_id=auth.uid() and status='new' and scheduled_at is not null) then
    raise exception 'У вас уже есть активная поездка или забронированный предзаказ'; end if;
  update public.orders set driver_id=auth.uid() where id=p_order_id and status='new' and driver_id is null
    and scheduled_at between now()+interval '30 minutes' and now()+interval '3 days' returning * into v_order;
  if not found then raise exception 'Этот предзаказ уже забронирован или недоступен'; end if;
  return v_order;
end;$function$;
revoke all on function public.ladygo_reserve_preorder(uuid) from public,anon;
grant execute on function public.ladygo_reserve_preorder(uuid) to authenticated;
