import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { SignJWT, jwtVerify } from "jose";
import { ACCESS_TOKEN_TTL_SECONDS } from "@/lib/mcp/constants";
import { oauthSigningKey } from "@/lib/mcp/oauth/keys";
import { randomToken, sha256Hex } from "@/lib/mcp/oauth/pkce";
import type { OauthStore } from "@/lib/mcp/oauth/store";

export type IssuedTokens = {
  accessToken: string;
  refreshToken: string;
  refreshTokenHash: string;
  expiresIn: number;
  scope: string;
  jti: string;
  idToken?: string;
};

export async function issueTokenSet(input: {
  issuer: string;
  subject: string;
  audience: string;
  clientId: string;
  scope: string;
  now?: number;
  email?: string | null;
  emailVerified?: boolean;
  includeIdToken?: boolean;
}): Promise<IssuedTokens> {
  const now = input.now ?? Date.now();
  const issuedAt = Math.floor(now / 1000);
  const jti = randomToken(16);
  const refreshToken = randomToken(32);
  const accessToken = await new SignJWT({
    token_use: "access",
    client_id: input.clientId,
    scope: input.scope
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(input.issuer)
    .setSubject(input.subject)
    .setAudience(input.audience)
    .setJti(jti)
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + ACCESS_TOKEN_TTL_SECONDS)
    .sign(oauthSigningKey());

  let idToken: string | undefined;
  if (input.includeIdToken) {
    const claims: Record<string, unknown> = {};
    if (input.email) {
      claims.email = input.email;
      claims.email_verified = Boolean(input.emailVerified);
    }
    idToken = await new SignJWT(claims)
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(input.issuer)
      .setSubject(input.subject)
      .setAudience(input.clientId)
      .setIssuedAt(issuedAt)
      .setExpirationTime(issuedAt + ACCESS_TOKEN_TTL_SECONDS)
      .sign(oauthSigningKey());
  }

  return {
    accessToken,
    refreshToken,
    refreshTokenHash: sha256Hex(refreshToken),
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    scope: input.scope,
    jti,
    idToken
  };
}

export async function verifyAccessToken(token: string, input: { issuer: string; audience: string; store: OauthStore }): Promise<AuthInfo> {
  const { payload } = await jwtVerify(token, oauthSigningKey(), {
    issuer: input.issuer,
    audience: input.audience,
    algorithms: ["HS256"],
    clockTolerance: 5
  });
  if (payload.token_use !== "access" || typeof payload.sub !== "string" || !payload.sub.trim()) {
    throw new Error("Invalid access token");
  }
  if (typeof payload.jti === "string" && (await input.store.isJtiRevoked(payload.jti))) {
    throw new Error("Revoked access token");
  }
  const scope = typeof payload.scope === "string" ? payload.scope.split(/\s+/).filter(Boolean) : [];
  const clientId = typeof payload.client_id === "string" ? payload.client_id : "";
  return {
    token,
    clientId,
    scopes: scope,
    expiresAt: payload.exp,
    resource: new URL(input.audience),
    extra: { userId: payload.sub }
  };
}

export function tokenResponse(tokens: IssuedTokens) {
  return {
    access_token: tokens.accessToken,
    token_type: "Bearer" as const,
    expires_in: tokens.expiresIn,
    refresh_token: tokens.refreshToken,
    scope: tokens.scope,
    ...(tokens.idToken ? { id_token: tokens.idToken } : {})
  };
}
