# Operations Runbook

## First Production Deploy

1. Create or select the Supabase project.
2. Run `supabase/migrations/001_initial_schema.sql`.
3. Configure Supabase Auth Site URL and Redirect URLs.
4. Register the GGG OAuth app.
5. Add all Vercel environment variables.
6. Deploy to Vercel.
7. Visit `/api/health`.
8. Sign in at `/login`.
9. Connect a GGG account from `/dashboard`.
10. Import `/openapi.json` into GPT Builder Actions.

## Smoke Tests

After deploy:

```bash
curl https://luminarchai.vercel.app/api/health
curl https://luminarchai.vercel.app/openapi.json
```

Browser flow:

- `/` renders landing page.
- `/login` accepts Supabase Auth credentials.
- `/dashboard` redirects when unauthenticated and renders when authenticated.
- "Connect GGG Account" redirects to GGG OAuth.
- Callback returns to `/dashboard?ggg=connected`.

GPT Action flow:

```bash
curl \
  -H "Authorization: Bearer $GPT_ACTION_API_KEY" \
  "https://luminarchai.vercel.app/api/poe/me?userId=<supabase-user-id>"
  https://luminarchai.vercel.app/api/poe/me
```

## Common Issues

### GGG callback fails

Check that `GGG_REDIRECT_URI` or derived `NEXT_PUBLIC_APP_URL + /api/auth/ggg/callback` exactly matches the redirect URI registered with GGG.

### Supabase login redirects to the wrong domain

Check Supabase Auth Site URL and Redirect URLs. Production should use the canonical Vercel/custom domain.

### GPT Action gets 401

Check the GPT Action auth mode is Bearer API key and the secret matches `GPT_ACTION_API_KEY`. Also confirm `userId` is present.

### GPT Action gets 409

The Supabase user exists but has not connected GGG yet, or the connection was disconnected.

### Stashes return 501

Expected for the MVP. GGG docs currently mark account stash endpoints as PoE1 only.
