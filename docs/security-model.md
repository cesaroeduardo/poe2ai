# Security Model

## Token Storage

GGG OAuth tokens are encrypted with AES-256-GCM in `lib/crypto.ts` before being written to Supabase.

Required secret:

```bash
ENCRYPTION_KEY=
```

Use a strong 32-byte value. Example:

```bash
openssl rand -base64 32
```

Never rotate this key without a token migration/reconnect plan. Existing encrypted tokens become unreadable if the key changes.

## Database Access

Sensitive tables:

- `ggg_connections`
- `oauth_states`
- `api_rate_limits`

These have RLS enabled and intentionally do not expose direct authenticated-client policies. Server routes use the Supabase service role for controlled reads/writes.

User-visible data:

- `profiles`
- `ggg_cache`

These have owner-based RLS policies.

## Rate Limiting

Rate limiting uses the Postgres RPC `consume_rate_limit`, backed by the `api_rate_limits` table. This works better on Vercel than in-memory state because serverless instances do not share memory.

`lib/rate-limit.ts` falls back to local memory only if the database call fails.

## Secrets Handling

Do not log:

- `access_token`
- `refresh_token`
- encrypted token payloads
- `GGG_CLIENT_SECRET`
- `SUPABASE_SERVICE_ROLE_KEY`
- `GPT_ACTION_API_KEY`

Route handlers return generic errors to avoid exposing provider payloads or internal secrets.

## GPT Action bridge

`requireActionAuth` accepts the shared `GPT_ACTION_API_KEY` plus a caller-supplied `userId` query parameter or `x-user-id` header. The key is not bound to one Supabase user. A caller who knows the key and another user's id can load that user's encrypted GGG connection. Manual upgrade-path calls can still authenticate with the key and no user id.

The MCP server does not accept a user id argument. `tools/call` requires an OAuth access token whose `sub` is the Luminarch user. Signing uses `MCP_OAUTH_JWT_SECRET`, or a key derived from `ENCRYPTION_KEY` when that secret is unset. GGG client secrets and tokens are not placed in MCP responses, plugin files, or OAuth metadata.

## External API Rules

Only use official GGG OAuth and developer API endpoints. Do not add routes that ask for or proxy:

- `POESESSID`
- browser cookies
- user passwords
- unofficial character-window endpoints unless explicitly approved and documented

