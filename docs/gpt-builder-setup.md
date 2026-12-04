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
Import from URL: https://luminarchai.vercel.app/openapi.json
```

Manual option:

Copy the full JSON from:

```text
public/openapi.json
```

The OpenAPI server URL is set to the production Vercel domain: `https://luminarchai.vercel.app`.

Note: the schema intentionally keeps repeated header parameters inline instead of using `$ref` for them. GPT Builder can fail to resolve parameter references and skip actions with a "missing or non-string name" error.

## Privacy Policy

Use:

```text
https://luminarchai.vercel.app/privacy
```

## Plugin replacement

Custom GPT Actions do not move to a ChatGPT plugin. Use `docs/mcp-chatgpt-migration.md` and the package in `plugins/luminarch`. Keep this Action setup until the GPT is retired.

## Required GPT Instructions

Add this to the GPT instructions so the model knows how to call the action:

```text
Use the LuminarchAI Actions API (or the Luminarch MCP tools once migrated).
Never ask users for POESESSID, browser cookies, passwords, access tokens, or refresh tokens. GGG login happens via official OAuth (or in Luminarch Companion with the official public PKCE client). Link codes are generated in the dashboard and pasted into the Companion app, never in chat.
Account connection is optional. If the user has connected their account and can provide the dashboard userId, use connected-mode API calls. If they have not connected an account, do not block; ask concise follow-up questions about their character, build, budget, current content, defenses, damage issues, and goals, then call /api/analysis/upgrade-path without userId using manualContext.
Luminarch Companion (optional): tracks the current area from Client.txt and the last item copied with Ctrl+Alt+C. When the user asks about quests, what to do next, or permanent campaign bonuses, call getCompanionCurrentContext (MCP: get_companion_context). If area is null or stale is true, ask which area they are in and call getCatalogArea (MCP: get_catalog_area).
If the user pastes item text (Ctrl+C or Ctrl+Alt+C) in chat, call parseItemText (MCP: parse_item_text). Do not guess item stats from memory.
If /api/poe/stashes returns 501, explain that PoE2 stashes are not enabled because the official GGG docs currently mark account stash endpoints as PoE1 only.
Catalog data comes from Guia do Exilado (MIT, credit to zahduk). Do not invent quest rewards not present in the API response.
```

## Fields To Fill

- Schema: import `https://luminarchai.vercel.app/openapi.json`
- Privacy Policy: `https://luminarchai.vercel.app/privacy`
- Authentication: API Key
- API Key value: `GPT_ACTION_API_KEY`
- API key auth style: Bearer
