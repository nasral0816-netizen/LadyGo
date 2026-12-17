begin;

create or replace function public.ladygo_record_signup_legal_acceptance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_terms_version text := nullif(new.raw_user_meta_data ->> 'legal_terms_version', '');
  v_privacy_version text := nullif(new.raw_user_meta_data ->> 'legal_privacy_version', '');
begin
  if v_terms_version is not null and v_privacy_version is not null then
    insert into public.user_legal_acceptances (
      user_id, terms_version, privacy_version, accepted_at, platform, app_version
    ) values (
      new.id,
      v_terms_version,
      v_privacy_version,
      now(),
      nullif(new.raw_user_meta_data ->> 'legal_platform', ''),
      nullif(new.raw_user_meta_data ->> 'legal_app_version', '')
    );
  end if;
  return new;
end;
$function$;

drop trigger if exists ladygo_record_signup_legal_acceptance on auth.users;
create trigger ladygo_record_signup_legal_acceptance
  after insert on auth.users
  for each row
  execute function public.ladygo_record_signup_legal_acceptance();

commit;
