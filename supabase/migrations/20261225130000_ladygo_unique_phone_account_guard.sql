begin;

-- Keep one LadyGo Auth account per Russian phone number.
-- Existing duplicate rows are preserved; only new or changed phone assignments
-- are rejected. Role-only updates, including driver approval/admin promotion,
-- do not create a second profile and remain unaffected.
create or replace function public.ladygo_guard_unique_profile_phone()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_new_digits text;
  v_old_digits text;
  v_phone10 text;
begin
  v_new_digits := pg_catalog.regexp_replace(coalesce(new.phone, ''), '[^0-9]', '', 'g');

  if pg_catalog.length(v_new_digits) = 11
     and pg_catalog.left(v_new_digits, 1) in ('7', '8') then
    v_phone10 := pg_catalog.right(v_new_digits, 10);
  elsif pg_catalog.length(v_new_digits) = 10 then
    v_phone10 := v_new_digits;
  else
    return new;
  end if;

  if tg_op = 'UPDATE' then
    v_old_digits := pg_catalog.regexp_replace(coalesce(old.phone, ''), '[^0-9]', '', 'g');
    if pg_catalog.length(v_old_digits) = 11
       and pg_catalog.left(v_old_digits, 1) in ('7', '8') then
      v_old_digits := pg_catalog.right(v_old_digits, 10);
    elsif pg_catalog.length(v_old_digits) <> 10 then
      v_old_digits := null;
    end if;

    -- Do not block role-only changes or harmless formatting updates for
    -- an already duplicated legacy profile.
    if v_old_digits is not distinct from v_phone10 then
      return new;
    end if;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('ladygo_profile_phone:' || v_phone10, 0)
  );

  if exists (
    select 1
    from public.profiles p
    where p.id <> new.id
      and (
        case
          when pg_catalog.length(pg_catalog.regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g')) = 11
               and pg_catalog.left(pg_catalog.regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g'), 1) in ('7', '8')
            then pg_catalog.right(pg_catalog.regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g'), 10)
          when pg_catalog.length(pg_catalog.regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g')) = 10
            then pg_catalog.regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g')
          else null
        end
      ) = v_phone10
  ) then
    raise exception using
      errcode = '23505',
      message = 'Этот номер уже привязан к существующему аккаунту LadyGo. Войдите в него по номеру и паролю.';
  end if;

  return new;
end;
$function$;

drop trigger if exists ladygo_unique_profile_phone_guard on public.profiles;
create trigger ladygo_unique_profile_phone_guard
before insert or update of phone on public.profiles
for each row
execute function public.ladygo_guard_unique_profile_phone();

revoke all on function public.ladygo_guard_unique_profile_phone() from public, anon, authenticated;

-- When a phone is used to appoint an administrator, never select an
-- arbitrary duplicate profile. An email identifies one exact Auth account;
-- a phone may be used only when it maps to exactly one profile.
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
  target_digits text;
  target_phone10 text;
  phone_match_count integer;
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

  if target_key ~ '^[+()0-9 .-]+$' then
    target_digits := regexp_replace(target_key, '[^0-9]', '', 'g');

    if length(target_digits) = 11 and left(target_digits, 1) in ('7', '8') then
      target_phone10 := right(target_digits, 10);
    elsif length(target_digits) = 10 then
      target_phone10 := target_digits;
    else
      raise exception 'Укажи корректный российский номер телефона';
    end if;

    select count(distinct p.id)
      into phone_match_count
    from public.profiles p
    where case
      when length(regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g')) = 11
           and left(regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g'), 1) in ('7', '8')
        then right(regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g'), 10)
      when length(regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g')) = 10
        then regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g')
      else null
    end = target_phone10;

    if phone_match_count > 1 then
      raise exception 'Для этого номера найдено несколько старых аккаунтов. Используй email нужного аккаунта или сначала объедини дубли.';
    elsif phone_match_count = 0 then
      raise exception 'Пользователь не найден. Укажи номер или email зарегистрированного аккаунта LadyGo';
    end if;

    select p.* into target
    from public.profiles p
    where case
      when length(regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g')) = 11
           and left(regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g'), 1) in ('7', '8')
        then right(regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g'), 10)
      when length(regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g')) = 10
        then regexp_replace(coalesce(p.phone, ''), '[^0-9]', '', 'g')
      else null
    end = target_phone10
    for update;
  else
    select p.* into target
    from public.profiles p
    where lower(p.email) = lower(target_key)
    for update;
  end if;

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

revoke all on function public.ladygo_set_admin_by_email(text, boolean) from public, anon;
grant execute on function public.ladygo_set_admin_by_email(text, boolean) to authenticated;

commit;
