# GPT Actions Integration

## Current MVP Authentication

The MVP uses API-key authentication between ChatGPT and this backend:

- GPT Action auth type: API key
- Auth style: Bearer
- Secret value: `GPT_ACTION_API_KEY`

The request must also include the user's Supabase id as a query parameter:

```text
?userId=<supabase-user-id>
```

That user id tells the backend which encrypted GGG connection to use. This is a bridge design for the first version; the code is structured so the Action can move to OAuth later.

## OpenAPI Schema

Use the deployed schema:

```text
https://poe2ai.vercel.app/openapi.json
```

During Vercel builds, `scripts/prepare-openapi.mjs` sets the OpenAPI `servers[0].url` to `NEXT_PUBLIC_APP_URL`, `VERCEL_PROJECT_PRODUCTION_URL`, or `VERCEL_URL`.

## Action Endpoints

- `GET /api/poe/me`: safe account summary.
- `GET /api/poe/characters`: list PoE2 characters.
- `GET /api/poe/characters/{characterId}/equipment`: character detail including equipment/inventory/passive data as returned by GGG.
- `GET /api/poe/stashes`: returns a clear `501` until an official PoE2 stash endpoint is confirmed.
- `POST /api/analysis/upgrade-path`: returns structured character data plus empty analysis arrays for GPT-side reasoning.

No endpoint returns `access_token`, `refresh_token`, encrypted token fields, or GGG credentials.

## How the GPT Should Use It

The GPT should:

1. Call `/api/poe/me` to confirm the user has connected GGG.
2. Call `/api/poe/characters` when it needs a character list.
3. Call `/api/poe/characters/{characterId}/equipment` or `/api/analysis/upgrade-path` before making build recommendations.
4. Treat `/api/poe/stashes` as unavailable for PoE2 until the backend is updated.

The GPT should not ask the user for POESESSID, cookies, passwords, or OAuth tokens.

## Future OAuth Action Upgrade

A later version can replace the `userId` bridge with GPT Actions OAuth. That will require:

- An OAuth authorization endpoint exposed by this app or Supabase.
- Token issuance scoped to the GPT Action.
- Mapping Action tokens to Supabase users.
- Updating `public/openapi.json` security schemes from API key bearer auth to OAuth.
