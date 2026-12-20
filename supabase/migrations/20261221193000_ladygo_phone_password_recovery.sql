-- Prepare existing LadyGo phone accounts for SMS-based password recovery.
-- Phone ownership is NOT marked verified here. Supabase Auth must send and verify
-- an SMS OTP before a user can obtain a session and change their password.
-- Ambiguous numbers shared by multiple existing accounts are deliberately skipped.
with candidates as (
  select
    id,
    case
      when digits ~ '^7[0-9]{10}$' then '+' || digits
      when digits ~ '^8[0-9]{10}$' then '+7' || right(digits, 10)
      when digits ~ '^[0-9]{10}$' then '+7' || digits
      else null
    end as normalized_phone
  from (
    select
      id,
      regexp_replace(coalesce(raw_user_meta_data->>'phone', ''), '\D', '', 'g') as digits
    from auth.users
    where raw_user_meta_data ? 'phone'
  ) source
),
unambiguous as (
  select
    id,
    normalized_phone,
    count(*) over (partition by normalized_phone) as account_count
  from candidates
  where normalized_phone is not null
)
update auth.users as target
set phone = unambiguous.normalized_phone,
    updated_at = now()
from unambiguous
where target.id = unambiguous.id
  and unambiguous.account_count = 1
  and target.phone is null;
