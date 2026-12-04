# LuminarchAI OAuth Bridge

Next.js + Supabase backend/auth bridge for a GPT named "LuminarchAI". It lets a user sign in with Supabase, connect a Grinding Gear Games account through official OAuth 2.1, stores encrypted server-side tokens, and exposes safe REST endpoints for GPT Actions.

## Stack

- Next.js App Router, TypeScript, Tailwind CSS
- Supabase Auth, Supabase Postgres, RLS
- Zod validation
- Native `fetch`
- OpenAPI 3.1 at `/public/openapi.json`

## Developer Docs

Additional context lives in `docs/`:

- `docs/architecture.md`
- `docs/vercel-deployment.md`
- `docs/gpt-actions-integration.md`
- `docs/gpt-builder-setup.md`
- `docs/ggg-oauth-application-request.md`
- `docs/security-model.md`
- `docs/operations-runbook.md`
- `docs/mcp-chatgpt-migration.md`

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Create a Supabase project, then copy `.env.example` to `.env.local` and fill:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
ENCRYPTION_KEY=
GPT_ACTION_API_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Use a 32-byte base64 value for `ENCRYPTION_KEY`, for example `openssl rand -base64 32`.

3. Run the SQL in `supabase/migrations/001_initial_schema.sql` using the Supabase SQL editor or the Supabase CLI:

```bash
supabase db push
```

4. Enable email/password auth in Supabase Auth. If email confirmation is enabled, confirm the test user before signing in.

5. Start the app:

```bash
npm run dev
```

## GGG OAuth Setup

Register an OAuth application in the Path of Exile developer settings and configure:

```bash
GGG_CLIENT_ID=
GGG_CLIENT_SECRET=
GGG_REDIRECT_URI=https://luminarchai.vercel.app/api/auth/ggg/callback
GGG_AUTHORIZATION_URL=https://www.pathofexile.com/oauth/authorize
GGG_TOKEN_URL=https://www.pathofexile.com/oauth/token
GGG_API_BASE_URL=https://api.pathofexile.com
GGG_SCOPES=account:profile account:characters
```

GGG confidential clients require a secure registered redirect URI. For production, deploy behind HTTPS and set `NEXT_PUBLIC_APP_URL` to the same origin.

## Vercel Deployment

The app includes `vercel.json` and a Vercel build script:

```bash
npm run vercel-build
```

That script prepares `public/openapi.json` with the deployed server URL and runs `next build`.

In Vercel, set the required environment variables from `.env.example`. In production, set:

```bash
NEXT_PUBLIC_APP_URL=https://luminarchai.vercel.app
```

If `GGG_REDIRECT_URI` is not set, the app derives it as:

```text
${NEXT_PUBLIC_APP_URL}/api/auth/ggg/callback
```

See `docs/vercel-deployment.md` for the full checklist, including Supabase redirect URLs and GGG OAuth settings.

## Testing the Flow

1. Open `/login` and create or sign into a Supabase account.
2. Open `/dashboard`.
3. Click "Connect GGG Account".
4. Approve the GGG OAuth request.
5. The callback should redirect to `/dashboard?ggg=connected`.
6. The dashboard should show connection status and characters when the official GGG endpoint returns them.

The app never asks for POESESSID, browser cookies, or user credentials for GGG.

## GPT Actions

Use `public/openapi.json` in GPT Builder Actions. For the MVP bridge:

- Authentication type: API key or bearer token
- Value: `GPT_ACTION_API_KEY`
- Add the user's Supabase id as the `userId` query parameter
- If the user has not connected GGG, omit `userId` and call `/api/analysis/upgrade-path` with `manualContext`

The dashboard shows the Supabase user id. This keeps the first version simple; the code is structured so this can be replaced with a full OAuth Action flow later.

## Official Endpoint Notes

Confirmed from GGG docs:

- OAuth authorization: `/oauth/authorize`
- OAuth token exchange and refresh: `/oauth/token`
- Profile: `GET https://api.pathofexile.com/profile`
- PoE2 characters: `GET /character/poe2`
- PoE2 character detail: `GET /character/poe2/{name}`

Not enabled:

- `/api/poe/stashes` returns `501` because GGG currently marks account stash endpoints as PoE1 only. The implementation includes a TODO and explicit error message: "GGG endpoint not configured. Confirm official endpoint before enabling."

## Security Design

- Tokens are encrypted server-side with AES-256-GCM before storage.
- Tokens are never returned to browser or GPT endpoints.
- Supabase service role is used only in server routes.
- `ggg_connections` and `oauth_states` have RLS enabled and no direct authenticated-client policies because they contain sensitive OAuth material.
- Browser routes require Supabase session cookies.
- GPT endpoints require either a Supabase session or `Authorization: Bearer <GPT_ACTION_API_KEY>` plus the `userId` query parameter.
- A Supabase Postgres-backed rate limiter protects OAuth and GPT endpoints on Vercel/serverless deployments, with an in-memory fallback if the database call fails.
