# GGG OAuth Application Request

This document is a practical guide for requesting the official Grinding Gear Games OAuth credentials needed by this app:

```bash
GGG_CLIENT_ID=
GGG_CLIENT_SECRET=
GGG_REDIRECT_URI=https://luminarchai.vercel.app/api/auth/ggg/callback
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
  - `https://luminarchai.vercel.app/api/auth/ggg/callback`
- Scopes:
  - `account:profile`
  - `account:characters`

Do not request `account:stashes` for the MVP. The current official API docs mark account stashes as PoE1 only, and the app intentionally returns `501` for `/api/poe/stashes` until a PoE2 endpoint is officially confirmed.

## Why Confidential Client

`luminarchai.vercel.app` is a hosted website with server-side code. GGG docs describe websites/web apps as the safer pattern because they can keep OAuth client credentials secure.

A confidential client requires a secure HTTPS redirect URI on a registered domain. This app uses:

```text
https://luminarchai.vercel.app/api/auth/ggg/callback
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
Subject: OAuth application request for Luminarch

Hello Grinding Gear Games team,

My name is Eduardo. I am a designer and developer who has been playing Path of Exile for years and genuinely admires the craft that goes into the game — both the depth of the systems and the quality of your work as a team.

I am writing to request OAuth access for a personal web application I built for Path of Exile 2 players.

PoE account name:
dudadecesaro#4588

Application name:
Luminarch

Client type requested:
Confidential Client

Grant types requested:
authorization_code with PKCE
refresh_token

Redirect URI:
https://luminarchai.vercel.app/api/auth/ggg/callback

Scopes requested:

account:profile
Reason: the app needs to identify the connected GGG account and display to the user that their account is linked.

account:characters
Reason: the app needs to retrieve the user's own Path of Exile 2 characters and character detail data so it can provide personalized build analysis.

Application description:
Luminarch (https://luminarchai.vercel.app) is a personal project I built as an exploration of how large language models can serve as learning tools in complex domains. PoE2 is exactly the kind of game where newer players face a steep learning curve — build theory, passive tree pathing, itemisation, endgame progression — and I wanted to see whether an LLM with access to a player's own character data could meaningfully help someone understand and improve their build.

The immediate motivation was practical: several friends recently started playing PoE2 for the first time and were feeling lost. I wanted to give them something useful — a way to connect their own account, get their character data surfaced, and ask questions about it in plain language. The app bridges a user's GGG account to a GPT Action so they can do exactly that.

The app does not ask for or store POESESSID, browser cookies, Path of Exile passwords, or unofficial credentials. OAuth tokens are stored server-side only and encrypted before persistence. The app uses the official GGG OAuth flow and only official developer API endpoints documented by GGG.

The app currently uses:
- GET https://api.pathofexile.com/profile
- GET https://api.pathofexile.com/character/poe2
- GET https://api.pathofexile.com/character/poe2/{characterName}

The app does not enable PoE2 stash access because the current official docs mark account stash endpoints as PoE1 only.

The app includes a visible third-party notice that it is not affiliated with or endorsed by Grinding Gear Games.

Contact email:
dudadecesaro@hotmail.com

Thank you for considering this request. I genuinely appreciate what your team has built, and I want to engage with the official API the right way.
```

## Reply To GGG Name Feedback

If GGG asks for a new name because the original application name could imply an association with an official resource, reply in the existing email thread with the updated application name and the same registration details.

```text
Subject: Re: OAuth application request for Luminarch

Hi GGG OAuth Team,

Thank you for the clarification. I understand the concern.

I would like to rename the application to:

Luminarch

The app will be presented as an independent third-party build assistant for Path of Exile 2 players, not as an official Path of Exile or Grinding Gear Games resource. References to Path of Exile 2 will be descriptive only, such as "Luminarch, a third-party build assistant for Path of Exile 2".

I will update the public app title, metadata, documentation, GPT Action name, and visible notices so the application name is "Luminarch".

The app will continue to include a visible notice that it is not affiliated with, endorsed by, or associated with Grinding Gear Games.

Updated application details:

PoE account name:
dudadecesaro#4588

Application name:
Luminarch

Client type requested:
Confidential Client

Grant types requested:
authorization_code with PKCE
refresh_token

Redirect URI:
https://luminarchai.vercel.app/api/auth/ggg/callback

Scopes requested:

account:profile
Reason: the app needs to identify the connected GGG account and display to the user that their account is linked.

account:characters
Reason: the app needs to retrieve the user's own Path of Exile 2 characters and character detail data so it can provide personalized build analysis.

Application description:
Luminarch (https://luminarchai.vercel.app) is an independent third-party build assistant for Path of Exile 2 players. It connects a user's own GGG account through OAuth so a configured GPT Action can help them understand their character data, ask build questions in plain language, and receive personalized analysis.

The app does not ask for or store POESESSID, browser cookies, Path of Exile passwords, or unofficial credentials. OAuth tokens are stored server-side only and encrypted before persistence. The app uses the official GGG OAuth flow and only official developer API endpoints documented by GGG.

The app currently uses:
- GET https://api.pathofexile.com/profile
- GET https://api.pathofexile.com/character/poe2
- GET https://api.pathofexile.com/character/poe2/{characterName}

The app does not enable PoE2 stash access because the current official docs mark account stash endpoints as PoE1 only.

Contact email:
dudadecesaro@hotmail.com

Please let me know if this updated name is acceptable.

Regards,
Eduardo
```

## After Approval

When GGG provides the credentials, set these in Vercel:

```bash
GGG_CLIENT_ID=the_client_id_from_ggg
GGG_CLIENT_SECRET=the_client_secret_from_ggg
GGG_REDIRECT_URI=https://luminarchai.vercel.app/api/auth/ggg/callback
GGG_AUTHORIZATION_URL=https://www.pathofexile.com/oauth/authorize
GGG_TOKEN_URL=https://www.pathofexile.com/oauth/token
GGG_API_BASE_URL=https://api.pathofexile.com
GGG_SCOPES=account:profile account:characters
NEXT_PUBLIC_APP_URL=https://luminarchai.vercel.app
```

Then redeploy the Vercel project and test:

1. Open `https://luminarchai.vercel.app/login`.
2. Sign in with Supabase.
3. Open `https://luminarchai.vercel.app/dashboard`.
4. Click "Connect GGG Account".
5. Complete the GGG consent screen.
6. Confirm the dashboard returns to `?ggg=connected`.

## Checklist Before Sending

- Confirm account name `dudadecesaro#4588` is correct.
- Confirm contact email `dudadecesaro@hotmail.com` is correct.
- Confirm `https://luminarchai.vercel.app` is live.
- Confirm `/privacy` works.
- Confirm the app visibly includes the third-party notice somewhere public or add it before launch.
- Do not mention unofficial endpoints.
- Do not mention POESESSID except to say the app does not ask for or store it.
