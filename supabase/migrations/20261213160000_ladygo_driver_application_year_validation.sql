-- Reject impossible vehicle model years before they can break driver approval.
-- Existing invalid application years are cleared; all other application data is preserved.
update public.driver_applications
set vehicle_year = null
where vehicle_year is not null
  and (vehicle_year < 1950 or vehicle_year > 2100);

update public.driver_profiles
set vehicle_year = null
where vehicle_year is not null
  and (vehicle_year < 1950 or vehicle_year > 2100);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.driver_applications'::regclass
      and conname = 'driver_applications_vehicle_year_check'
  ) then
    alter table public.driver_applications
      add constraint driver_applications_vehicle_year_check
      check (vehicle_year is null or vehicle_year between 1950 and 2100);
  end if;
end
$$;
