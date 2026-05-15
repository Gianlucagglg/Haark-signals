-- =====================================================================
-- Haark Signals — initial schema
-- =====================================================================
-- Tables are prefixed `signals_` so this database can later host other
-- Haark sub-products without naming collisions. All tables enable RLS;
-- only the row owner (auth.uid()) can read/write their own data. Edge
-- Functions use the service role key to bypass RLS server-side.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- signals_profiles
-- ---------------------------------------------------------------------
create table if not exists public.signals_profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  email        text,
  full_name    text,
  company_name text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- signals_crm_integrations
-- ---------------------------------------------------------------------
create table if not exists public.signals_crm_integrations (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null references auth.users(id) on delete cascade,
  provider                text not null check (provider in ('hubspot', 'salesforce', 'pipedrive')),
  access_token_encrypted  text not null,
  refresh_token_encrypted text,
  expires_at              timestamptz,
  scopes                  text[],
  external_account_id     text,
  external_account_name   text,
  is_active               boolean not null default true,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

create index if not exists signals_crm_integrations_user_provider_idx
  on public.signals_crm_integrations (user_id, provider)
  where is_active;

-- ---------------------------------------------------------------------
-- signals_usage_events
-- ---------------------------------------------------------------------
-- Every quota-relevant event (signal reveal, detection call, etc.).
-- Used to compute monthly quota usage. `month_key` is `YYYY-MM` (UTC).
create table if not exists public.signals_usage_events (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  event_type         text not null,
  provider           text,
  source_object_type text,
  source_object_id   text,
  signal_type        text,
  month_key          text not null,
  created_at         timestamptz not null default now()
);

create index if not exists signals_usage_events_user_month_idx
  on public.signals_usage_events (user_id, month_key);

-- ---------------------------------------------------------------------
-- signals_revealed_signals
-- ---------------------------------------------------------------------
-- A signal is "revealed" when its details are shown to the user. We
-- store the payload so that re-opening the same CRM object within the
-- month does NOT consume a new quota slot (idempotent reveals).
create table if not exists public.signals_revealed_signals (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  provider           text,
  source_object_type text,
  source_object_id   text,
  signal_type        text,
  signal_payload     jsonb,
  month_key          text not null,
  created_at         timestamptz not null default now()
);

create unique index if not exists signals_revealed_signals_unique_idx
  on public.signals_revealed_signals (user_id, month_key, provider, source_object_type, source_object_id, signal_type);

-- ---------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------
create or replace function public.signals_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_signals_profiles_updated on public.signals_profiles;
create trigger trg_signals_profiles_updated
  before update on public.signals_profiles
  for each row execute function public.signals_set_updated_at();

drop trigger if exists trg_signals_crm_integrations_updated on public.signals_crm_integrations;
create trigger trg_signals_crm_integrations_updated
  before update on public.signals_crm_integrations
  for each row execute function public.signals_set_updated_at();

-- ---------------------------------------------------------------------
-- Auto-provision a profile row on signup
-- ---------------------------------------------------------------------
create or replace function public.signals_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.signals_profiles (id, email, full_name, company_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', null),
    coalesce(new.raw_user_meta_data->>'company_name', null)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_signals on auth.users;
create trigger on_auth_user_created_signals
  after insert on auth.users
  for each row execute function public.signals_handle_new_user();

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.signals_profiles           enable row level security;
alter table public.signals_crm_integrations   enable row level security;
alter table public.signals_usage_events       enable row level security;
alter table public.signals_revealed_signals   enable row level security;

-- signals_profiles
drop policy if exists "signals_profiles_select_own" on public.signals_profiles;
create policy "signals_profiles_select_own"
  on public.signals_profiles for select
  using (auth.uid() = id);

drop policy if exists "signals_profiles_update_own" on public.signals_profiles;
create policy "signals_profiles_update_own"
  on public.signals_profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- signals_crm_integrations
drop policy if exists "signals_crm_integrations_select_own" on public.signals_crm_integrations;
create policy "signals_crm_integrations_select_own"
  on public.signals_crm_integrations for select
  using (auth.uid() = user_id);

-- Inserts/updates/deletes for integrations are done by Edge Functions
-- using the service role key; we do not grant the user direct write
-- access to avoid letting them tamper with encrypted tokens.

-- signals_usage_events
drop policy if exists "signals_usage_events_select_own" on public.signals_usage_events;
create policy "signals_usage_events_select_own"
  on public.signals_usage_events for select
  using (auth.uid() = user_id);

-- signals_revealed_signals
drop policy if exists "signals_revealed_signals_select_own" on public.signals_revealed_signals;
create policy "signals_revealed_signals_select_own"
  on public.signals_revealed_signals for select
  using (auth.uid() = user_id);
