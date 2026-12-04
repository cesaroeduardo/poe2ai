# Vercel Deployment

## Overview

The repository is ready for Vercel. `vercel.json` tells Vercel to run:

```bash
npm run vercel-build
```

That command updates `public/openapi.json` with the deployed URL and then runs `next build`.

## Required Vercel Environment Variables

Set these in Vercel Project Settings > Environment Variables:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

GGG_CLIENT_ID=
GGG_CLIENT_SECRET=
GGG_AUTHORIZATION_URL=https://www.pathofexile.com/oauth/authorize
GGG_TOKEN_URL=https://www.pathofexile.com/oauth/token
GGG_API_BASE_URL=https://api.pathofexile.com
GGG_SCOPES=account:profile account:characters

ENCRYPTION_KEY=
GPT_ACTION_API_KEY=
NEXT_PUBLIC_APP_URL=https://luminarchai.vercel.app
MCP_OAUTH_JWT_SECRET=
```

`MCP_OAUTH_JWT_SECRET` signs MCP access tokens. Set it before relying on the ChatGPT plugin. If it is empty, signing falls back to a digest of `ENCRYPTION_KEY`. Optional `MCP_OAUTH_PUBLIC_CLIENT_ID`, `MCP_OAUTH_PUBLIC_CLIENT_REDIRECT_URIS`, and `MCP_OAUTH_CIMD_HOST_ALLOWLIST` stay empty for ChatGPT CIMD. Do not set `MCP_OAUTH_STORE`.

Apply `supabase/migrations/003_mcp_oauth.sql` in the Supabase SQL editor before the plugin OAuth flow is used in production. The deployment does not run that SQL. Details are in `docs/mcp-chatgpt-migration.md`.

`GGG_REDIRECT_URI` is optional if `NEXT_PUBLIC_APP_URL` is set. The app will derive:

```text
https://luminarchai.vercel.app/api/auth/ggg/callback
```

You can still set `GGG_REDIRECT_URI` explicitly if the registered GGG redirect needs to differ.

## Supabase URL Configuration

In Supabase Auth URL Configuration:

- Site URL: `https://luminarchai.vercel.app`
- Redirect URLs:
  - `https://luminarchai.vercel.app/**`
  - `http://localhost:3000/**`
  - optionally `https://*-<your-vercel-team-or-account>.vercel.app/**` for Vercel preview deployments

Supabase documents that Vercel preview URLs can be allowlisted with wildcard redirect URLs.

## GGG OAuth Configuration

In the GGG developer application settings, register the exact production callback:

```text
https://luminarchai.vercel.app/api/auth/ggg/callback
```

GGG confidential clients require secure registered redirect URIs. Do not rely on localhost or preview URLs for the production OAuth app unless GGG has explicitly approved that redirect.

## Vercel Preview Deployments

Preview deployments are useful for UI checks and non-GGG paths, but GGG OAuth usually requires exact registered redirect URIs. Use production for end-to-end GGG OAuth unless you register a separate preview/staging OAuth app.

## Health Check

The app exposes:

```text
GET /api/health
```

It returns a small JSON payload and does not touch Supabase or GGG.

