import { env } from "@/lib/env";
import { getAccountProfile, type GggProfile, type GggTokenResponse } from "@/lib/ggg/client";
import { isMockMode, MOCK_PROFILE } from "@/lib/ggg/mock";
import { buildGggUserAgent } from "@/lib/ggg/policy";

/**
 * Exchanges a GGG PKCE authorization code using the official public OAuth client (NO client_secret).
 * Used by Luminarch Companion so GGG_CLIENT_SECRET never enters the desktop executable.
 */
export async function exchangePublicGggCode(input: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
  scopes?: string[];
}): Promise<{ token: GggTokenResponse; profile: GggProfile }> {
  if (isMockMode()) {
    return {
      token: {
        access_token: "mock-public-access-token",
        expires_in: 3600,
        token_type: "bearer",
        scope: (input.scopes ?? env.gggScopes()).join(" "),
        username: MOCK_PROFILE.name,
        sub: MOCK_PROFILE.uuid
      },
      profile: MOCK_PROFILE
    };
  }

  const publicClientId = env.gggPublicClientId();
  if (!publicClientId) {
    throw new Error("GGG_PUBLIC_CLIENT_ID is not configured on the server.");
  }

  const body = new URLSearchParams({
    client_id: publicClientId,
    grant_type: "authorization_code",
    code: input.code,
    redirect_uri: input.redirectUri,
    scope: (input.scopes ?? env.gggScopes()).join(" "),
    code_verifier: input.codeVerifier
  });

  const response = await fetch(env.gggTokenUrl(), {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": buildGggUserAgent(publicClientId)
    },
    body
  });

  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error(`GGG public OAuth token exchange failed (${response.status}).`);
  }

  const token = (await response.json()) as GggTokenResponse;
  const profilePayload = await getAccountProfile(token.access_token).catch(() => null);
  const profile: GggProfile =
    (profilePayload && "profile" in profilePayload ? profilePayload.profile : profilePayload) ?? {
      uuid: token.sub,
      name: token.username
    };

  return { token, profile };
}
