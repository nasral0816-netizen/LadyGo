-- Cancel stale ordinary orders after 36 hours.
-- Scheduled rides are measured from scheduled_at; active trips are never auto-cancelled.
CREATE OR REPLACE FUNCTION public.guard_order_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public','pg_temp'
AS $function$
DECLARE actor_role text; request_role text;
BEGIN
  SELECT p.role INTO actor_role FROM public.profiles p WHERE p.id=auth.uid();
  request_role:=coalesce(nullif(current_setting('request.jwt.claim.role',true),''),nullif((nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role'),''));

  IF request_role='service_role' AND old.status='arrived' AND new.status=old.status
    AND old.driver_id IS NOT NULL AND new.driver_id=old.driver_id
    AND (to_jsonb(new)-array['price_rub','estimated_price_rub','price_quote_id','pricing_breakdown'])
      =(to_jsonb(old)-array['price_rub','estimated_price_rub','price_quote_id','pricing_breakdown']) THEN RETURN new; END IF;

  IF new.passenger_id IS DISTINCT FROM old.passenger_id
    OR new.pickup_lat IS DISTINCT FROM old.pickup_lat OR new.pickup_lng IS DISTINCT FROM old.pickup_lng
    OR new.destination_lat IS DISTINCT FROM old.destination_lat OR new.destination_lng IS DISTINCT FROM old.destination_lng
    OR new.pickup_address IS DISTINCT FROM old.pickup_address OR new.destination_address IS DISTINCT FROM old.destination_address
    OR new.requested_for IS DISTINCT FROM old.requested_for OR new.notes IS DISTINCT FROM old.notes
    OR new.created_at IS DISTINCT FROM old.created_at OR new.scheduled_at IS DISTINCT FROM old.scheduled_at
    OR new.stops IS DISTINCT FROM old.stops OR new.tariff_id IS DISTINCT FROM old.tariff_id
    OR new.estimated_price_rub IS DISTINCT FROM old.estimated_price_rub
    OR new.payment_method IS DISTINCT FROM old.payment_method THEN
    RAISE EXCEPTION 'Данные заказа нельзя изменить после отправки';
  END IF;

  IF new.status='cancelled' AND old.status IN ('new','accepted','arrived','in_progress')
    AND new.driver_id IS NOT DISTINCT FROM old.driver_id
    AND new.price_rub IS NOT DISTINCT FROM old.price_rub AND new.cancelled_at IS NOT NULL THEN
    IF old.passenger_id=auth.uid() THEN RETURN new;
    ELSIF actor_role='driver' AND old.driver_id=auth.uid() AND old.status IN ('accepted','arrived') THEN RETURN new;
    ELSIF actor_role IN ('admin','super_admin') THEN RETURN new;
    ELSIF request_role='service_role' AND old.status IN ('new','accepted') THEN RETURN new;
    END IF;
  END IF;

  IF actor_role='driver' THEN
    IF old.status='new' AND new.status='accepted' AND new.driver_id=auth.uid() AND new.price_rub>0 THEN RETURN new;
    ELSIF old.status='new' AND new.status='declined' AND new.driver_id IS NULL AND new.price_rub IS NULL THEN RETURN new;
    ELSIF old.driver_id=auth.uid() AND new.driver_id=old.driver_id AND new.price_rub=old.price_rub
      AND ((old.status='accepted' AND new.status='arrived') OR (old.status='arrived' AND new.status='in_progress')
      OR (old.status='in_progress' AND new.status='completed')) THEN RETURN new;
    END IF;
  ELSIF actor_role='passenger' AND old.passenger_id=auth.uid() AND old.status='new'
    AND new.status='cancelled' AND new.driver_id IS NULL AND new.price_rub IS NULL THEN RETURN new;
  END IF;
  RAISE EXCEPTION 'Недопустимое изменение заказа';
END;
$function$;

CREATE OR REPLACE FUNCTION public.ladygo_expire_stale_orders_36h()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public','pg_temp'
AS $function$
DECLARE v_count integer;
BEGIN
  PERFORM set_config('request.jwt.claim.role','service_role',true);
  UPDATE public.orders
  SET status='cancelled',
      cancelled_at=now(),
      cancellation_reason='Автоматическая отмена: заказ не завершён в течение 36 часов'
  WHERE status IN ('new','accepted')
    AND COALESCE(scheduled_at,created_at) < now()-interval '36 hours';
  GET DIAGNOSTICS v_count=ROW_COUNT;
  RETURN v_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.ladygo_expire_stale_orders_36h() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ladygo_expire_stale_orders_36h() TO service_role;

DO $$
BEGIN
  IF EXISTS(SELECT 1 FROM pg_extension WHERE extname='pg_cron') THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname='ladygo-expire-stale-orders-36h';
    PERFORM cron.schedule('ladygo-expire-stale-orders-36h','*/5 * * * *',
      $job$SELECT public.ladygo_expire_stale_orders_36h();$job$);
  END IF;
END $$;
