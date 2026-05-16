# GPT Builder Setup

Use this checklist in the GPT Builder Actions screen.

## Authentication

Select:

```text
Authentication: API Key
Auth Type: Bearer
API Key: the same secret configured as GPT_ACTION_API_KEY in Vercel
```

Do not paste `SUPABASE_SERVICE_ROLE_KEY`, `GGG_CLIENT_SECRET`, `ENCRYPTION_KEY`, or any GGG OAuth token into GPT Builder.

## Schema

Recommended option:

```text
Import from URL: https://your-production-domain.com/openapi.json
```

Manual option:

Copy the full JSON from:

```text
public/openapi.json
```

After deploy, `npm run vercel-build` rewrites the OpenAPI server URL to the deployed domain. Locally the committed file intentionally keeps `https://YOUR_DOMAIN_HERE`.

## Privacy Policy

Use:

```text
https://your-production-domain.com/privacy
```

## Required GPT Instructions

Add this to the GPT instructions so the model knows how to call the action:

```text
Use the Path of Exile 2 AI Actions API only through the configured Action.
Never ask users for POESESSID, browser cookies, passwords, access tokens, or refresh tokens.
If an API call requires x-user-id and it is not known, ask the user to open the app dashboard and provide their Supabase User ID shown there.
If /api/poe/stashes returns 501, explain that PoE2 stashes are not enabled because the official GGG docs currently mark account stash endpoints as PoE1 only.
Before giving personalized build advice, call /api/poe/me and then /api/poe/characters or /api/analysis/upgrade-path.
```

## Fields To Fill

- Schema: import `https://your-production-domain.com/openapi.json`
- Privacy Policy: `https://your-production-domain.com/privacy`
- Authentication: API Key
- API Key value: `GPT_ACTION_API_KEY`
- API key auth style: Bearer

