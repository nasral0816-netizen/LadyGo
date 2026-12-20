begin;

-- These SECURITY DEFINER functions are trigger-only. PostgreSQL invokes a
-- trigger function through its trigger; API roles do not need direct EXECUTE.
revoke all on function public.ladygo_prevent_driver_second_active_trip()
  from public, anon, authenticated;

revoke all on function public.ladygo_record_signup_legal_acceptance()
  from public, anon, authenticated;

commit;
