-- LadyGo 2.0.20: shorten each driver's incoming order offer to exactly 15 seconds.
-- Preserve the existing dispatch selection, locking, and retry behavior; change only expiry.
do $migration$
declare
  v_definition text;
begin
  select pg_get_functiondef('public.ladygo_dispatch_next_driver(uuid)'::regprocedure)
    into v_definition;
  if position('interval ''30 seconds''' in v_definition) = 0 then
    raise exception 'Expected 30-second driver offer expiry was not found; refusing unsafe migration';
  end if;
  v_definition := replace(v_definition, 'interval ''30 seconds''', 'interval ''15 seconds''');
  execute v_definition;
end;
$migration$;
