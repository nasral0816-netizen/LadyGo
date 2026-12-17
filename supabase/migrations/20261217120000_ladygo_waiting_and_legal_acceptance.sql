begin;

-- All active LadyGo tariffs use the same published waiting policy.
update public.city_tariff_configs
set free_wait_min = 2,
    wait_per_min_rub = 15,
    updated_at = now()
where active = true
  and tariff_id in ('standard','economy','comfort','comfort_plus');

-- Store explicit, auditable acceptance of the ride terms and privacy policy.
create table if not exists public.user_legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  terms_version text not null,
  privacy_version text not null,
  accepted_at timestamptz not null default now(),
  platform text,
  app_version text
);

create index if not exists user_legal_acceptances_user_accepted_idx
  on public.user_legal_acceptances (user_id, accepted_at desc);

alter table public.user_legal_acceptances enable row level security;

grant select, insert on public.user_legal_acceptances to authenticated;

drop policy if exists "Users can read own legal acceptances" on public.user_legal_acceptances;
create policy "Users can read own legal acceptances"
  on public.user_legal_acceptances
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can record own legal acceptance" on public.user_legal_acceptances;
create policy "Users can record own legal acceptance"
  on public.user_legal_acceptances
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

commit;
