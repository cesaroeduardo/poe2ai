# Architecture

## Purpose

This app is the backend/auth bridge for the GPT "LuminarchAI". It lets a user sign into this app with Supabase Auth, connect a Grinding Gear Games account through official GGG OAuth, and expose a small JSON API that GPT Actions can call.

The app must never ask for or store `POESESSID`, browser cookies, or GGG credentials. It stores only OAuth tokens, encrypted server-side before persistence.

## Main Components

- `app/`: Next.js App Router pages and route handlers.
- `components/`: browser UI for login and dashboard.
- `lib/supabase/`: Supabase SSR browser/server clients plus service-role client.
- `lib/ggg/`: OAuth helpers, official GGG API client, and token refresh logic.
- `lib/crypto.ts`: AES-256-GCM token encryption/decryption.
- `lib/rate-limit.ts`: Supabase-backed rate limiting for serverless deployments.
- `supabase/migrations/001_initial_schema.sql`: database schema, indexes, RLS, and RPCs.
- `public/openapi.json`: OpenAPI 3.1 schema used by GPT Actions.
- `app/api/mcp/route.ts`: stateless Streamable HTTP MCP server for the ChatGPT plugin.
- `app/oauth/` and `app/.well-known/`: OAuth 2.1 authorization server for that MCP resource.
- `plugins/luminarch/`: portable plugin package (`plugin.json`, `mcp.json`, skill, assets).
- `scripts/prepare-openapi.mjs`: prepares `public/openapi.json` with the deployed server URL during Vercel builds.

## Request Flow

```mermaid
sequenceDiagram
  participant User
  participant App as Next.js App
  participant Supabase
  participant GGG as GGG OAuth/API
  participant GPT as GPT Action

  User->>App: Sign in with email/password
  App->>Supabase: Supabase Auth session
  User->>App: Click Connect GGG Account
  App->>Supabase: Store OAuth state + PKCE verifier
  App->>GGG: Redirect to /oauth/authorize
  GGG->>App: Callback with code + state
  App->>Supabase: Validate state
  App->>GGG: Exchange code for tokens
  App->>GGG: Fetch /profile
  App->>Supabase: Store encrypted tokens
  GPT->>App: Bearer GPT_ACTION_API_KEY + ?userId=
  App->>Supabase: Load encrypted connection
  App->>GGG: Call official account/character endpoints
  App->>GPT: Return safe JSON, never tokens
```

## Confirmed GGG API Surface

Confirmed official endpoints used by the MVP:

- OAuth authorize: `https://www.pathofexile.com/oauth/authorize`
- OAuth token: `https://www.pathofexile.com/oauth/token`
- Account profile: `GET https://api.pathofexile.com/profile`
- PoE2 characters: `GET https://api.pathofexile.com/character/poe2`
- PoE2 character detail: `GET https://api.pathofexile.com/character/poe2/{name}`

Stashes are intentionally not enabled for PoE2. GGG docs currently mark account stash endpoints as PoE1 only, so `/api/poe/stashes` returns `501`.
