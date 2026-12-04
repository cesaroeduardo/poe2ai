-- Luminarch Companion devices, sync state, manual characters/gear, and Guia do Exilado catalog.
-- Note: 003_mcp_oauth.sql already occupies sequence 003, so this migration is 004.
-- Run this in the Supabase SQL editor or via `supabase db push`.

-- Linked desktop companion devices (only token sha256 hash is stored; raw token is never persisted)
create table if not exists public.companion_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text,
  token_hash text not null unique,
  app_version text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz,
  revoked_at timestamptz
);

create index if not exists companion_devices_user_id_idx
  on public.companion_devices(user_id);

-- Single-use device link codes (10 min TTL, only sha256 hash stored)
create table if not exists public.device_link_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null unique,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists device_link_codes_expires_at_idx
  on public.device_link_codes(expires_at);

-- Manual companion characters (UUID generated on PC, synced with revision concurrency)
create table if not exists public.companion_characters (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  class text,
  ascendancy text,
  level integer,
  main_skill text,
  support_gems jsonb not null default '[]',
  league text,
  is_active boolean not null default false,
  ggg_character_id text,
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create unique index if not exists companion_one_active_character
  on public.companion_characters(user_id)
  where is_active and deleted_at is null;

create index if not exists companion_characters_user_updated_idx
  on public.companion_characters(user_id, updated_at desc);

-- Manual gear captured via Ctrl+Alt+C / Ctrl+C
create table if not exists public.companion_gear (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid not null references public.companion_characters(id) on delete cascade,
  slot text not null,
  raw_text text not null,
  game_lang text,
  parsed jsonb not null,
  ggg_item jsonb,
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (character_id, slot)
);

create index if not exists companion_gear_user_updated_idx
  on public.companion_gear(user_id, updated_at desc);

-- Current observed area and active character state
create table if not exists public.companion_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  area_id text,
  area_level integer,
  active_character_id uuid,
  device_id uuid references public.companion_devices(id) on delete set null,
  observed_at timestamptz not null,
  updated_at timestamptz not null default now()
);

-- Append-only area / level / death / login log events
create table if not exists public.companion_area_events (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid references public.companion_devices(id) on delete set null,
  area_id text,
  area_level integer,
  event_type text not null,
  character_name text,
  occurred_at timestamptz not null
);

create index if not exists companion_area_events_user_occurred_idx
  on public.companion_area_events(user_id, occurred_at desc);

-- Campaign permanent bonus progress
create table if not exists public.companion_bonus_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  bonus_id text not null,
  done boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, bonus_id)
);

-- Sync idempotency ledger
create table if not exists public.companion_sync_ops (
  op_id uuid primary key,
  device_id uuid not null references public.companion_devices(id) on delete cascade,
  received_at timestamptz not null default now(),
  result text not null
);

create index if not exists companion_sync_ops_device_received_idx
  on public.companion_sync_ops(device_id, received_at desc);

-- Versioned Guia do Exilado catalog (supports rollback by toggling is_active)
create table if not exists public.catalog_versions (
  id uuid primary key default gen_random_uuid(),
  source_repo text not null default 'zahduk/guia-do-exilado',
  source_commit text not null,
  is_active boolean not null default false,
  imported_at timestamptz not null default now(),
  unique (source_repo, source_commit)
);

create index if not exists catalog_versions_active_idx
  on public.catalog_versions(is_active)
  where is_active;

create table if not exists public.catalog_areas (
  version_id uuid not null references public.catalog_versions(id) on delete cascade,
  area_id text not null,
  act integer,
  name_en text not null,
  name_pt text,
  town boolean not null default false,
  level_min numeric,
  level_max numeric,
  primary key (version_id, area_id)
);

create table if not exists public.catalog_guide_steps (
  version_id uuid not null references public.catalog_versions(id) on delete cascade,
  step_id text not null,
  act integer not null,
  position integer not null,
  area_id text not null,
  kind text,
  title_pt text,
  title_en text,
  target_area_id text,
  notes jsonb not null default '{}',
  rewards jsonb not null default '[]',
  primary key (version_id, step_id)
);

create index if not exists catalog_guide_steps_area_idx
  on public.catalog_guide_steps(version_id, area_id, position);

create table if not exists public.catalog_bonuses (
  version_id uuid not null references public.catalog_versions(id) on delete cascade,
  bonus_id text not null,
  act integer,
  area_id text,
  category text,
  title text,
  how text,
  value numeric,
  primary key (version_id, bonus_id)
);

create index if not exists catalog_bonuses_area_idx
  on public.catalog_bonuses(version_id, area_id);

create table if not exists public.catalog_quests (
  version_id uuid not null references public.catalog_versions(id) on delete cascade,
  quest_id text not null,
  act text,
  name_en text not null,
  name_pt text,
  optional boolean,
  reward_en text,
  reward_pt text,
  area_id text,
  pt_reviewed boolean not null default false,
  primary key (version_id, quest_id)
);

-- Row Level Security: user tables (owner read-only; writes go through server API with service role)
alter table public.companion_devices enable row level security;
alter table public.device_link_codes enable row level security;
alter table public.companion_characters enable row level security;
alter table public.companion_gear enable row level security;
alter table public.companion_state enable row level security;
alter table public.companion_area_events enable row level security;
alter table public.companion_bonus_progress enable row level security;
alter table public.companion_sync_ops enable row level security;

create policy "companion_characters_select_own" on public.companion_characters
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "companion_gear_select_own" on public.companion_gear
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "companion_state_select_own" on public.companion_state
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "companion_area_events_select_own" on public.companion_area_events
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "companion_bonus_progress_select_own" on public.companion_bonus_progress
  for select to authenticated using ((select auth.uid()) = user_id);

-- Sensitive tables: service role only, no client policies
revoke all on table public.companion_devices from anon, authenticated;
revoke all on table public.device_link_codes from anon, authenticated;
revoke all on table public.companion_sync_ops from anon, authenticated;

-- Catalog tables: read-only for authenticated users; writes via sync script with service role
alter table public.catalog_versions enable row level security;
alter table public.catalog_areas enable row level security;
alter table public.catalog_guide_steps enable row level security;
alter table public.catalog_bonuses enable row level security;
alter table public.catalog_quests enable row level security;

create policy "catalog_versions_read" on public.catalog_versions
  for select to authenticated using (true);
create policy "catalog_areas_read" on public.catalog_areas
  for select to authenticated using (true);
create policy "catalog_guide_steps_read" on public.catalog_guide_steps
  for select to authenticated using (true);
create policy "catalog_bonuses_read" on public.catalog_bonuses
  for select to authenticated using (true);
create policy "catalog_quests_read" on public.catalog_quests
  for select to authenticated using (true);
