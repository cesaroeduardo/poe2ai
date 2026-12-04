-- MCP OAuth 2.1 state for the Luminarch ChatGPT plugin.
-- Run this in the Supabase SQL editor. The app does not apply it automatically.
-- Service role only. No authenticated or anon policies.

create table if not exists public.mcp_oauth_clients (
  client_id text primary key,
  client_name text,
  redirect_uris text[] not null,
  grant_types text[] not null default array['authorization_code', 'refresh_token'],
  response_types text[] not null default array['code'],
  token_endpoint_auth_method text not null default 'none',
  scope text,
  created_at timestamptz not null default now()
);

create table if not exists public.mcp_oauth_codes (
  code_hash text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null,
  redirect_uri text not null,
  resource text not null,
  scope text not null,
  code_challenge text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz
);

create index if not exists mcp_oauth_codes_expires_at_idx on public.mcp_oauth_codes(expires_at);

create table if not exists public.mcp_oauth_refresh_tokens (
  token_hash text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null,
  resource text not null,
  scope text not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  replaced_by_hash text
);

create index if not exists mcp_oauth_refresh_expires_at_idx on public.mcp_oauth_refresh_tokens(expires_at);

create table if not exists public.mcp_oauth_revocations (
  jti text primary key,
  expires_at timestamptz not null
);

alter table public.mcp_oauth_clients enable row level security;
alter table public.mcp_oauth_codes enable row level security;
alter table public.mcp_oauth_refresh_tokens enable row level security;
alter table public.mcp_oauth_revocations enable row level security;

revoke all on table public.mcp_oauth_clients from anon, authenticated;
revoke all on table public.mcp_oauth_codes from anon, authenticated;
revoke all on table public.mcp_oauth_refresh_tokens from anon, authenticated;
revoke all on table public.mcp_oauth_revocations from anon, authenticated;
