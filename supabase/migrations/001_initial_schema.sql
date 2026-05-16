create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);

create table if not exists public.ggg_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  ggg_account_name text,
  ggg_account_id text,
  access_token_encrypted text not null,
  refresh_token_encrypted text,
  expires_at timestamptz,
  scopes text[],
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  disconnected_at timestamptz
);

create table if not exists public.oauth_states (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null default 'ggg',
  state text not null,
  code_verifier text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz
);

create table if not exists public.ggg_cache (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  resource_type text not null,
  resource_key text,
  payload jsonb not null,
  cached_at timestamptz not null default now(),
  expires_at timestamptz
);

create index if not exists ggg_connections_user_id_idx on public.ggg_connections(user_id);
create unique index if not exists ggg_connections_one_active_per_user_idx
  on public.ggg_connections(user_id)
  where disconnected_at is null;
create index if not exists oauth_states_state_idx on public.oauth_states(state);
create index if not exists oauth_states_expires_at_idx on public.oauth_states(expires_at);
create index if not exists ggg_cache_user_resource_idx
  on public.ggg_cache(user_id, resource_type, resource_key);
create index if not exists ggg_cache_expires_at_idx on public.ggg_cache(expires_at);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_ggg_connections_updated_at on public.ggg_connections;
create trigger set_ggg_connections_updated_at
before update on public.ggg_connections
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.ggg_connections enable row level security;
alter table public.oauth_states enable row level security;
alter table public.ggg_cache enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
on public.profiles for select
to authenticated
using (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "ggg_cache_select_own" on public.ggg_cache;
create policy "ggg_cache_select_own"
on public.ggg_cache for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "ggg_cache_insert_own" on public.ggg_cache;
create policy "ggg_cache_insert_own"
on public.ggg_cache for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "ggg_cache_update_own" on public.ggg_cache;
create policy "ggg_cache_update_own"
on public.ggg_cache for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "ggg_cache_delete_own" on public.ggg_cache;
create policy "ggg_cache_delete_own"
on public.ggg_cache for delete
to authenticated
using (auth.uid() = user_id);

comment on table public.ggg_connections is
  'Stores encrypted OAuth tokens. RLS is enabled, but direct authenticated-client policies are intentionally omitted so only server-side service-role code can read token rows.';

comment on table public.oauth_states is
  'Temporary OAuth state and PKCE verifier storage. Direct authenticated-client policies are intentionally omitted; API routes manage these records server-side.';
