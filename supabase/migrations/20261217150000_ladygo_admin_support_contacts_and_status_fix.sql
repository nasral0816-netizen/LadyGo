-- Admin-only support inbox with sender contact details and valid ticket status transitions.
create or replace function public.ladygo_admin_list_support_tickets()
returns table (
  id uuid,
  user_id uuid,
  subject text,
  message text,
  status text,
  admin_reply text,
  created_at timestamptz,
  updated_at timestamptz,
  sender_phone text,
  sender_name text,
  sender_email text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $function$
begin
  if not public.ladygo_is_admin() then
    raise exception 'Только администратор может просматривать обращения поддержки';
  end if;

  return query
  select
    t.id, t.user_id, t.subject, t.message, t.status, t.admin_reply, t.created_at, t.updated_at,
    coalesce(nullif(p.phone, ''), nullif(dp.phone, ''), nullif(da.phone, ''), '') as sender_phone,
    coalesce(nullif(dp.display_name, ''), nullif(da.full_name, ''), '') as sender_name,
    coalesce(p.email, '') as sender_email
  from public.support_tickets t
  left join public.profiles p on p.id = t.user_id
  left join public.driver_profiles dp on dp.driver_id = t.user_id
  left join lateral (
    select a.phone, a.full_name from public.driver_applications a
    where a.user_id = t.user_id order by a.created_at desc limit 1
  ) da on true
  order by t.created_at desc
  limit 100;
end;
$function$;

revoke all on function public.ladygo_admin_list_support_tickets() from public, anon;
grant execute on function public.ladygo_admin_list_support_tickets() to authenticated;

create or replace function public.ladygo_admin_update_support_ticket(
  p_ticket_id uuid, p_status text, p_admin_reply text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
begin
  if not public.ladygo_is_admin() then
    raise exception 'Только администратор может изменять обращения поддержки';
  end if;
  if p_ticket_id is null or p_status not in ('open', 'in_progress', 'resolved') then
    raise exception 'Некорректный статус обращения';
  end if;
  if p_admin_reply is not null and char_length(trim(p_admin_reply)) < 3 then
    raise exception 'Ответ должен содержать не менее 3 символов';
  end if;
  update public.support_tickets
  set status = p_status,
      admin_reply = case when p_admin_reply is null then admin_reply else trim(p_admin_reply) end,
      updated_at = now()
  where id = p_ticket_id;
  if not found then raise exception 'Обращение не найдено'; end if;
end;
$function$;

revoke all on function public.ladygo_admin_update_support_ticket(uuid, text, text) from public, anon;
grant execute on function public.ladygo_admin_update_support_ticket(uuid, text, text) to authenticated;
