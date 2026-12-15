-- Fix driver application approval for invalid legacy vehicle years and allow admin lookup by email or phone.
create or replace function public.ladygo_review_driver_application()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  ) then
    raise exception 'Только администратор может проверять заявки';
  end if;

  if old.status = 'pending' and new.status in ('approved','rejected') then
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();

    if new.status = 'approved' then
      -- Do not let a mistyped year (for example 4664) block approval.
      if new.vehicle_year is not null
         and (new.vehicle_year < 1950 or new.vehicle_year > 2100) then
        new.vehicle_year := null;
      end if;

      update public.profiles
      set role = 'driver', phone = new.phone
      where id = new.user_id;

      insert into public.driver_profiles (
        driver_id, display_name, phone, experience,
        vehicle_make, vehicle_model, vehicle_color, vehicle_plate, vehicle_year,
        avatar_url, vehicle_photo_url, updated_at
      ) values (
        new.user_id, new.full_name, new.phone, new.experience,
        new.vehicle_make, new.vehicle_model, new.vehicle_color, new.vehicle_plate, new.vehicle_year,
        new.avatar_url, new.vehicle_photo_url, now()
      )
      on conflict (driver_id) do update set
        display_name = excluded.display_name,
        phone = excluded.phone,
        experience = excluded.experience,
        vehicle_make = excluded.vehicle_make,
        vehicle_model = excluded.vehicle_model,
        vehicle_color = excluded.vehicle_color,
        vehicle_plate = excluded.vehicle_plate,
        vehicle_year = excluded.vehicle_year,
        avatar_url = excluded.avatar_url,
        vehicle_photo_url = excluded.vehicle_photo_url,
        updated_at = now();
    end if;
  elsif new.user_id is distinct from old.user_id
     or new.full_name is distinct from old.full_name
     or new.phone is distinct from old.phone
     or new.experience is distinct from old.experience
     or new.vehicle_make is distinct from old.vehicle_make
     or new.vehicle_model is distinct from old.vehicle_model
     or new.vehicle_color is distinct from old.vehicle_color
     or new.vehicle_plate is distinct from old.vehicle_plate
     or new.vehicle_year is distinct from old.vehicle_year
     or new.avatar_url is distinct from old.avatar_url
     or new.vehicle_photo_url is distinct from old.vehicle_photo_url
     or new.status is distinct from old.status then
    raise exception 'Недопустимое изменение заявки';
  end if;
  return new;
end;
$function$;

create or replace function public.ladygo_set_admin_by_email(target_email text, grant_access boolean)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  target public.profiles%rowtype;
  admin_count integer;
  target_key text;
  target_phone text;
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.is_super_admin = true
  ) then
    raise exception 'Недостаточно прав';
  end if;

  if grant_access then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('ladygo_admin_cap_15', 0)
    );
  end if;

  target_key := trim(coalesce(target_email, ''));
  if length(target_key) < 5 then
    raise exception 'Укажи email или номер телефона зарегистрированного пользователя';
  end if;
  target_phone := regexp_replace(target_key, '\D', '', 'g');

  select p.* into target
  from public.profiles p
  where lower(p.email) = lower(target_key)
     or (
       target_key ~ '^[+()0-9 .-]+$'
       and length(target_phone) >= 5
       and (
         regexp_replace(coalesce(p.phone, ''), '\D', '', 'g') = target_phone
         or lower(p.email) = lower('phone-' || target_phone || '@auth.ladygo.app')
       )
     )
  order by case when lower(p.email) = lower(target_key) then 0 else 1 end,
           p.created_at desc
  limit 1
  for update;

  if not found then
    raise exception 'Пользователь не найден. Укажи email или номер телефона аккаунта, зарегистрированного в LadyGo';
  end if;

  if target.id = auth.uid() then
    raise exception 'Нельзя изменять собственные права главного администратора';
  end if;

  if target.is_super_admin then
    raise exception 'Главного администратора нельзя снять';
  end if;

  if grant_access then
    if target.role = 'admin' then return; end if;

    select count(*) into admin_count
    from public.profiles
    where role = 'admin' and is_super_admin = false;

    if admin_count >= 15 then
      raise exception 'Достигнут лимит: 15 обычных администраторов';
    end if;

    if target.role not in ('passenger', 'driver') then
      raise exception 'Эту роль нельзя назначить администратором';
    end if;

    update public.profiles
    set admin_previous_role = target.role,
        role = 'admin'
    where id = target.id;
  else
    if target.role <> 'admin' then return; end if;

    update public.profiles
    set role = case
      when admin_previous_role in ('passenger','driver') then admin_previous_role
      else 'passenger'
    end,
    admin_previous_role = null
    where id = target.id;
  end if;
end;
$function$;
