# GPT Actions Integration

## Current MVP Authentication

The MVP uses API-key authentication between ChatGPT and this backend:

- GPT Action auth type: API key
- Auth style: Bearer
- Secret value: `GPT_ACTION_API_KEY`

Connected-account requests must include the user's Supabase id as a query parameter:

```text
?userId=<supabase-user-id>
```

That user id tells the backend which encrypted GGG connection to use. Anyone who has `GPT_ACTION_API_KEY` can pass another user's id and read that user's GGG data. This stays in place until custom GPTs are retired. The ChatGPT plugin must not copy it. MCP uses OAuth and takes the user id only from the access token. See [MCP migration](./mcp-chatgpt-migration.md).

Manual analysis does not require `userId`. For users who have not connected GGG, the GPT should ask for the current scenario and call `/api/analysis/upgrade-path` with `manualContext`.

## OpenAPI Schema

Use the deployed schema:

```text
https://luminarchai.vercel.app/openapi.json
```

During Vercel builds, `scripts/prepare-openapi.mjs` sets the OpenAPI `servers[0].url` to `NEXT_PUBLIC_APP_URL`, `VERCEL_PROJECT_PRODUCTION_URL`, or `VERCEL_URL`.

## Action Endpoints

- `GET /api/poe/me`: safe account summary.
- `GET /api/poe/characters`: list PoE2 characters.
- `GET /api/poe/characters/{characterId}/equipment`: character detail including equipment/inventory/passive data as returned by GGG.
- `GET /api/poe/stashes`: returns a clear `501` until an official PoE2 stash endpoint is confirmed.
- `POST /api/analysis/upgrade-path`: returns structured character data plus empty analysis arrays for GPT-side reasoning.
- `POST /api/analysis/upgrade-path` also supports manual mode when no connected account is available.

No endpoint returns `access_token`, `refresh_token`, encrypted token fields, or GGG credentials.

## How the GPT Should Use It

The GPT should:

1. Ask whether the user wants to connect their GGG account or continue manually.
2. If connected, call `/api/poe/me` to confirm the account and `/api/poe/characters` when it needs a character list.
3. If not connected, ask for class, ascendancy, level, league, main skill, current content, budget, defenses, resistances, damage issues, survivability issues, and notable gear.
4. Call `/api/analysis/upgrade-path` in connected mode or manual mode before making build recommendations.
5. Treat `/api/poe/stashes` as unavailable for PoE2 until the backend is updated.

The GPT should not ask the user for POESESSID, cookies, passwords, or OAuth tokens.

## Future OAuth Action Upgrade

A later version can replace the `userId` bridge with GPT Actions OAuth. That will require:

- An OAuth authorization endpoint exposed by this app or Supabase.
- Token issuance scoped to the GPT Action.
- Mapping Action tokens to Supabase users.
- Updating `public/openapi.json` security schemes from API key bearer auth to OAuth.
