import { env } from "@/lib/env";
import { isMockMode, MOCK_PROFILE, MOCK_CHARACTERS, getMockCharacterEquipment } from "@/lib/ggg/mock";

export type GggTokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in: number | null;
  token_type: string;
  scope?: string;
  username?: string;
  sub?: string;
};

export type GggProfile = {
  uuid?: string;
  name?: string;
  locale?: string | null;
  twitch?: { name: string } | null;
};

export type StoredGggConnection = {
  id: string;
  user_id: string;
  access_token_encrypted: string;
  refresh_token_encrypted: string | null;
  expires_at: string | null;
  scopes: string[] | null;
  ggg_account_name: string | null;
  ggg_account_id: string | null;
  connected_at: string | null;
};

export class GggApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code = "GGG_API_ERROR"
  ) {
    super(message);
  }
}

export function buildAuthorizationUrl(input: {
  state: string;
  codeChallenge: string;
  scopes?: string[];
}) {
  const url = new URL(env.gggAuthorizationUrl());
  url.searchParams.set("client_id", env.gggClientId());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", (input.scopes ?? env.gggScopes()).join(" "));
  url.searchParams.set("state", input.state);
  url.searchParams.set("redirect_uri", env.gggRedirectUri());
  url.searchParams.set("code_challenge", input.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  return url;
}

function tokenBody(extra: Record<string, string>) {
  const body = new URLSearchParams({
    client_id: env.gggClientId(),
    ...extra
  });
  const secret = env.gggClientSecret();
  if (secret) {
    body.set("client_secret", secret);
  }
  return body;
}

async function postToken(body: URLSearchParams): Promise<GggTokenResponse> {
  const response = await fetch(env.gggTokenUrl(), {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "OAuth poe2ai/0.1.0"
    },
    body
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new GggApiError(payload?.error_description ?? "GGG token exchange failed", response.status);
  }

  return response.json();
}

export function exchangeCodeForToken(input: { code: string; codeVerifier: string; scopes?: string[] }) {
  return postToken(
    tokenBody({
      grant_type: "authorization_code",
      code: input.code,
      redirect_uri: env.gggRedirectUri(),
      scope: (input.scopes ?? env.gggScopes()).join(" "),
      code_verifier: input.codeVerifier
    })
  );
}

export function refreshAccessToken(refreshToken: string) {
  return postToken(
    tokenBody({
      grant_type: "refresh_token",
      refresh_token: refreshToken
    })
  );
}

export async function requestGggApi<T>(path: string, accessToken: string, init?: RequestInit): Promise<T> {
  const url = new URL(path, env.gggApiBaseUrl());
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
      "User-Agent": "OAuth poe2ai/0.1.0",
      ...(init?.headers ?? {})
    }
  });

  if (response.status === 429) {
    throw new GggApiError("GGG API rate limit reached. Try again later.", 429, "GGG_RATE_LIMITED");
  }
  if (response.status === 401) {
    throw new GggApiError("GGG access token expired or revoked.", 401, "GGG_UNAUTHORIZED");
  }
  if (response.status === 403) {
    throw new GggApiError("GGG token does not include the required scope.", 403, "GGG_FORBIDDEN");
  }
  if (!response.ok) {
    throw new GggApiError("GGG API request failed.", response.status);
  }

  return response.json();
}

export function getAccountProfile(accessToken: string) {
  if (isMockMode()) return Promise.resolve(MOCK_PROFILE);
  return requestGggApi<{ profile?: GggProfile } & GggProfile>("/profile", accessToken);
}

export function getCharacters(accessToken: string) {
  if (isMockMode()) return Promise.resolve(MOCK_CHARACTERS);
  return requestGggApi<{ characters: unknown[] }>("/character/poe2", accessToken);
}

export function getCharacterEquipment(accessToken: string, characterName: string) {
  if (isMockMode()) return Promise.resolve(getMockCharacterEquipment(characterName));
  return requestGggApi<{ character: unknown | null }>(
    `/character/poe2/${encodeURIComponent(characterName)}`,
    accessToken
  );
}

export async function getStashes() {
  // TODO: GGG docs mark account stash endpoints as PoE1 only. Confirm an official PoE2 stash endpoint before enabling.
  throw new GggApiError("GGG endpoint not configured. Confirm official endpoint before enabling.", 501, "GGG_ENDPOINT_NOT_CONFIGURED");
}
