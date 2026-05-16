# GGG OAuth Application Request

This document is a practical guide for requesting the official Grinding Gear Games OAuth credentials needed by this app:

```bash
GGG_CLIENT_ID=
GGG_CLIENT_SECRET=
GGG_REDIRECT_URI=https://poe2ai.vercel.app/api/auth/ggg/callback
```

Official reference: https://www.pathofexile.com/developer/docs/index

## Important Context From GGG Docs

GGG does not provide a self-service OAuth app creation flow like some other platforms. Registration is handled directly by GGG at their discretion.

Send the request to:

```text
oauth@grindinggear.com
```

GGG says requests are considered low priority and may not receive a fast response, especially around league launches. They also warn that low-effort or obviously generated requests may be rejected, so personalize the email and show that you understand their policies.

## What To Request

For this app, request:

- Client type: `Confidential Client`
- Grant types:
  - `authorization_code with PKCE`
  - `refresh_token`
- Redirect URI:
  - `https://poe2ai.vercel.app/api/auth/ggg/callback`
- Scopes:
  - `account:profile`
  - `account:characters`

Do not request `account:stashes` for the MVP. The current official API docs mark account stashes as PoE1 only, and the app intentionally returns `501` for `/api/poe/stashes` until a PoE2 endpoint is officially confirmed.

## Why Confidential Client

`poe2ai.vercel.app` is a hosted website with server-side code. GGG docs describe websites/web apps as the safer pattern because they can keep OAuth client credentials secure.

A confidential client requires a secure HTTPS redirect URI on a registered domain. This app uses:

```text
https://poe2ai.vercel.app/api/auth/ggg/callback
```

## Information GGG Asks You To Include

The official docs list these required items:

1. Your PoE account name, including the four digit discriminator.
2. Your application's name.
3. The OAuth client type you want to register.
4. The grant types you require.
5. The scopes you are interested in, and why you need each one.
6. A secure redirect URI for a confidential client using the authorization code grant.

## Email Draft

Use this as a starting point, but edit it in your own voice before sending.

```text
Subject: OAuth application request for Path of Exile 2 AI

Hello Grinding Gear Games team,

I would like to request OAuth access for a web application I am building for Path of Exile 2 players.

PoE account name:
YOUR_ACCOUNT_NAME#1234

Application name:
Path of Exile 2 AI

Client type requested:
Confidential Client

Grant types requested:
authorization_code with PKCE
refresh_token

Redirect URI:
https://poe2ai.vercel.app/api/auth/ggg/callback

Scopes requested:

account:profile
Reason: the app needs to identify the connected GGG account and show the user that their account connection is active.

account:characters
Reason: the app needs to let the user retrieve their own Path of Exile 2 characters and official character detail data, including equipment/inventory data when returned by the official API, so the user can receive personalized build analysis.

Application description:
Path of Exile 2 AI is a web app hosted at https://poe2ai.vercel.app. Users sign in to the app, connect their Grinding Gear Games account through official OAuth, and then use a GPT Action to request analysis of their own PoE2 character data.

The app does not ask for or store POESESSID, browser cookies, Path of Exile passwords, or unofficial credentials. OAuth tokens are stored server-side only and encrypted before persistence. The app uses the official GGG OAuth flow and only official developer API endpoints documented by GGG.

The app currently uses:
- GET https://api.pathofexile.com/profile
- GET https://api.pathofexile.com/character/poe2
- GET https://api.pathofexile.com/character/poe2/{characterName}

The app does not enable PoE2 stash access because the current official docs mark account stash endpoints as PoE1 only.

The app includes a visible third-party notice that it is not affiliated with or endorsed by Grinding Gear Games.

Contact email:
YOUR_EMAIL

Thank you for your time.
```

## After Approval

When GGG provides the credentials, set these in Vercel:

```bash
GGG_CLIENT_ID=the_client_id_from_ggg
GGG_CLIENT_SECRET=the_client_secret_from_ggg
GGG_REDIRECT_URI=https://poe2ai.vercel.app/api/auth/ggg/callback
GGG_AUTHORIZATION_URL=https://www.pathofexile.com/oauth/authorize
GGG_TOKEN_URL=https://www.pathofexile.com/oauth/token
GGG_API_BASE_URL=https://api.pathofexile.com
GGG_SCOPES=account:profile account:characters
NEXT_PUBLIC_APP_URL=https://poe2ai.vercel.app
```

Then redeploy the Vercel project and test:

1. Open `https://poe2ai.vercel.app/login`.
2. Sign in with Supabase.
3. Open `https://poe2ai.vercel.app/dashboard`.
4. Click "Connect GGG Account".
5. Complete the GGG consent screen.
6. Confirm the dashboard returns to `?ggg=connected`.

## Checklist Before Sending

- Replace `YOUR_ACCOUNT_NAME#1234`.
- Replace `YOUR_EMAIL`.
- Confirm `https://poe2ai.vercel.app` is live.
- Confirm `/privacy` works.
- Confirm the app visibly includes the third-party notice somewhere public or add it before launch.
- Do not mention unofficial endpoints.
- Do not mention POESESSID except to say the app does not ask for or store it.
