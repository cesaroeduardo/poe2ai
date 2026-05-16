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

## External API Rules

Only use official GGG OAuth and developer API endpoints. Do not add routes that ask for or proxy:

- `POESESSID`
- browser cookies
- user passwords
- unofficial character-window endpoints unless explicitly approved and documented

