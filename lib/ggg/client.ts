import { env } from "@/lib/env";
import { isMockMode, MOCK_PROFILE, MOCK_CHARACTERS, getMockCharacterEquipment } from "@/lib/ggg/mock";
import { buildGggUserAgent, getGggCooldown, hashCooldownKey, recordGggResponseCooldown } from "@/lib/ggg/policy";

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
    public code = "GGG_API_ERROR",
    public retryAfterSeconds?: number
  ) {
    super(message);
  }
}

export type GggCallOptions = {
  cooldownKey?: string;
  recordUnauthorized?: boolean;
};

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

function assertCooldownOpen(key: string | undefined) {
  if (!key) return;
  const blocked = getGggCooldown(key);
  if (!blocked) return;
  const retryAfterSeconds = Math.max(1, Math.ceil((blocked.until - Date.now()) / 1000));
  throw new GggApiError("GGG API rate limit reached. Try again later.", 429, "GGG_RATE_LIMITED", retryAfterSeconds);
}

async function postToken(body: URLSearchParams, cooldownKey?: string): Promise<GggTokenResponse> {
  assertCooldownOpen(cooldownKey);
  const response = await fetch(env.gggTokenUrl(), {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": buildGggUserAgent(env.gggClientId())
    },
    body
  });

  if (!response.ok) {
    recordGggResponseCooldown({
      key: cooldownKey,
      status: response.status,
      headers: response.headers,
      recordUnauthorized: true
    });
    await response.body?.cancel().catch(() => undefined);
    throw new GggApiError("GGG token exchange failed", response.status, "GGG_TOKEN_ERROR");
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
    }),
    hashCooldownKey("ggg:code", input.code)
  );
}

export function refreshAccessToken(refreshToken: string) {
  return postToken(
    tokenBody({
      grant_type: "refresh_token",
      refresh_token: refreshToken
    }),
    hashCooldownKey("ggg:refresh", refreshToken)
  );
}

export async function requestGggApi<T>(
  path: string,
  accessToken: string,
  init?: RequestInit,
  options?: GggCallOptions
): Promise<T> {
  assertCooldownOpen(options?.cooldownKey);
  const url = new URL(path, env.gggApiBaseUrl());
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
      "User-Agent": buildGggUserAgent(env.gggClientId()),
      ...(init?.headers ?? {})
    }
  });

  recordGggResponseCooldown({
    key: options?.cooldownKey,
    status: response.status,
    headers: response.headers,
    recordUnauthorized: options?.recordUnauthorized
  });

  if (response.status === 429) {
    const retryAfterSeconds = Number(response.headers.get("retry-after")) || undefined;
    await response.body?.cancel().catch(() => undefined);
    throw new GggApiError(
      "GGG API rate limit reached. Try again later.",
      429,
      "GGG_RATE_LIMITED",
      Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : 60
    );
  }
  if (response.status === 401) {
    await response.body?.cancel().catch(() => undefined);
    throw new GggApiError("GGG access token expired or revoked.", 401, "GGG_UNAUTHORIZED");
  }
  if (response.status === 403) {
    await response.body?.cancel().catch(() => undefined);
    throw new GggApiError("GGG token does not include the required scope.", 403, "GGG_FORBIDDEN");
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new GggApiError("GGG API request failed.", response.status);
  }

  return response.json();
}

export async function getAccountProfile(accessToken: string, options?: GggCallOptions) {
  if (isMockMode()) return MOCK_PROFILE;
  return requestGggApi<{ profile?: GggProfile } & GggProfile>("/profile", accessToken, undefined, options);
}

export async function getCharacters(accessToken: string, options?: GggCallOptions) {
  if (isMockMode()) return MOCK_CHARACTERS;
  return requestGggApi<{ characters: unknown[] }>("/character/poe2", accessToken, undefined, options);
}

export async function getCharacterEquipment(accessToken: string, characterName: string, options?: GggCallOptions) {
  if (isMockMode()) return getMockCharacterEquipment(characterName);
  return requestGggApi<{ character: unknown | null }>(
    `/character/poe2/${encodeURIComponent(characterName)}`,
    accessToken,
    undefined,
    options
  );
}

export function gggAccessCooldownKey(userId: string, path: string) {
  return hashCooldownKey(`ggg:api:${userId}:${path}`, userId);
}

export async function getStashes() {
  // TODO: GGG docs mark account stash endpoints as PoE1 only. Confirm an official PoE2 stash endpoint before enabling.
  throw new GggApiError("GGG endpoint not configured. Confirm official endpoint before enabling.", 501, "GGG_ENDPOINT_NOT_CONFIGURED");
}
