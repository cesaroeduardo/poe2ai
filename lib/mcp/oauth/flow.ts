import { AUTH_CODE_TTL_SECONDS, REFRESH_TOKEN_TTL_SECONDS } from "@/lib/mcp/constants";
import {
  exactResource,
  normalizeScope,
  OauthError,
  redirectUriAllowed,
  resolveOauthClient
} from "@/lib/mcp/oauth/clients";
import { randomToken, readSignedPayload, sha256Hex, signPayload, verifyPkce } from "@/lib/mcp/oauth/pkce";
import type { OauthStore, StoredRefreshToken } from "@/lib/mcp/oauth/store";
import { issueTokenSet, tokenResponse, verifyAccessToken } from "@/lib/mcp/oauth/tokens";

export type AuthorizeRequest = {
  clientId: string;
  redirectUri: string;
  resource: string;
  scope: string;
  state: string | null;
  codeChallenge: string;
  codeChallengeMethod: string;
  responseType: string;
};

export type ConsentPayload = AuthorizeRequest & {
  userId: string;
  exp: number;
};

function formValue(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value : null;
}

export function parseAuthorizeParams(params: URLSearchParams): AuthorizeRequest {
  const clientId = params.get("client_id") ?? "";
  const redirectUri = params.get("redirect_uri") ?? "";
  const resource = params.get("resource") ?? "";
  const state = params.get("state");
  const codeChallenge = params.get("code_challenge") ?? "";
  const codeChallengeMethod = params.get("code_challenge_method") ?? "";
  const responseType = params.get("response_type") ?? "";

  if (!clientId || clientId.length > 2048) throw new OauthError("invalid_request", "client_id is required.");
  if (!redirectUri || !resource) throw new OauthError("invalid_request", "redirect_uri and resource are required.");
  if (responseType !== "code") throw new OauthError("unsupported_response_type", "Only response_type=code is supported.");
  if (codeChallengeMethod !== "S256") throw new OauthError("invalid_request", "code_challenge_method must be S256.");
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(codeChallenge)) {
    throw new OauthError("invalid_request", "code_challenge is invalid.");
  }
  if (state && state.length > 2048) throw new OauthError("invalid_request", "state is too long.");

  return {
    clientId,
    redirectUri,
    resource,
    scope: normalizeScope(params.get("scope")),
    state,
    codeChallenge,
    codeChallengeMethod,
    responseType
  };
}

export function authorizationRedirect(input: {
  redirectUri: string;
  issuer: string;
  state: string | null;
  code?: string;
  error?: string;
  description?: string;
}) {
  const url = new URL(input.redirectUri);
  if (input.code) url.searchParams.set("code", input.code);
  if (input.error) url.searchParams.set("error", input.error);
  if (input.description) url.searchParams.set("error_description", input.description);
  if (input.state) url.searchParams.set("state", input.state);
  url.searchParams.set("iss", input.issuer);
  return url.toString();
}

export async function validateAuthorizeClient(input: {
  request: AuthorizeRequest;
  configuredResource: string;
  store: OauthStore;
  fetchImpl?: typeof fetch;
}) {
  const resource = exactResource(input.request.resource, input.configuredResource);
  if (!resource) throw new OauthError("invalid_target", "resource does not match this MCP server.");
  const client = await resolveOauthClient(input.request.clientId, input.store, input.fetchImpl);
  if (!client) throw new OauthError("invalid_client", "OAuth client is not registered.");
  if (!redirectUriAllowed(input.request.redirectUri, client.redirectUris)) {
    throw new OauthError("invalid_request", "redirect_uri is not registered for this client.");
  }
  return { client, resource };
}

export function createConsentToken(input: ConsentPayload) {
  return signPayload(input);
}

export function readConsentToken(token: string, userId: string, now = Date.now()) {
  const payload = readSignedPayload<ConsentPayload>(token);
  if (!payload || payload.userId !== userId || payload.exp < now) return null;
  return payload;
}

export async function createAuthorizationCode(input: {
  userId: string;
  request: AuthorizeRequest;
  configuredResource: string;
  issuer: string;
  store: OauthStore;
  fetchImpl?: typeof fetch;
  now?: number;
}) {
  const { resource } = await validateAuthorizeClient(input);
  const now = input.now ?? Date.now();
  const code = randomToken(32);
  await input.store.saveCode({
    codeHash: sha256Hex(code),
    userId: input.userId,
    clientId: input.request.clientId,
    redirectUri: input.request.redirectUri,
    resource,
    scope: input.request.scope,
    codeChallenge: input.request.codeChallenge,
    expiresAt: new Date(now + AUTH_CODE_TTL_SECONDS * 1000).toISOString()
  });
  return authorizationRedirect({
    redirectUri: input.request.redirectUri,
    issuer: input.issuer,
    state: input.request.state,
    code
  });
}

async function issueForUser(input: {
  store: OauthStore;
  issuer: string;
  subject: string;
  audience: string;
  clientId: string;
  scope: string;
  now: number;
  loadIdentity?: (userId: string) => Promise<{ email: string | null; emailVerified: boolean }>;
}) {
  const identity = input.loadIdentity ? await input.loadIdentity(input.subject).catch(() => null) : null;
  const includeIdToken = input.scope.split(/\s+/).includes("openid");
  const tokens = await issueTokenSet({
    issuer: input.issuer,
    subject: input.subject,
    audience: input.audience,
    clientId: input.clientId,
    scope: input.scope,
    now: input.now,
    email: identity?.email,
    emailVerified: identity?.emailVerified,
    includeIdToken
  });
  const refresh: StoredRefreshToken = {
    tokenHash: tokens.refreshTokenHash,
    userId: input.subject,
    clientId: input.clientId,
    resource: input.audience,
    scope: input.scope,
    expiresAt: new Date(input.now + REFRESH_TOKEN_TTL_SECONDS * 1000).toISOString(),
    revokedAt: null,
    replacedByHash: null
  };
  await input.store.saveRefresh(refresh);
  return tokenResponse(tokens);
}

export async function exchangeAuthorizationCode(input: {
  form: FormData;
  issuer: string;
  configuredResource: string;
  store: OauthStore;
  fetchImpl?: typeof fetch;
  loadIdentity?: (userId: string) => Promise<{ email: string | null; emailVerified: boolean }>;
  now?: number;
}) {
  const clientId = formValue(input.form, "client_id") ?? "";
  const code = formValue(input.form, "code") ?? "";
  const redirectUri = formValue(input.form, "redirect_uri") ?? "";
  const codeVerifier = formValue(input.form, "code_verifier") ?? "";
  const resourceRaw = formValue(input.form, "resource") ?? "";
  if (formValue(input.form, "client_secret")) {
    throw new OauthError("invalid_client", "Public clients must not send a client secret.", 401);
  }
  if (!clientId || !code || !redirectUri || !codeVerifier || !resourceRaw) {
    throw new OauthError("invalid_request", "code, redirect_uri, code_verifier, resource, and client_id are required.");
  }
  const resource = exactResource(resourceRaw, input.configuredResource);
  if (!resource) throw new OauthError("invalid_target", "resource does not match this MCP server.");
  const client = await resolveOauthClient(clientId, input.store, input.fetchImpl);
  if (!client || !redirectUriAllowed(redirectUri, client.redirectUris)) {
    throw new OauthError("invalid_client", "OAuth client is not registered.", 401);
  }

  const stored = await input.store.consumeCode(sha256Hex(code), new Date(input.now ?? Date.now()));
  if (!stored || stored.clientId !== clientId || stored.redirectUri !== redirectUri || stored.resource !== resource) {
    throw new OauthError("invalid_grant", "Authorization code is invalid or already used.");
  }
  if (!verifyPkce(codeVerifier, stored.codeChallenge)) {
    throw new OauthError("invalid_grant", "PKCE verification failed.");
  }

  return issueForUser({
    store: input.store,
    issuer: input.issuer,
    subject: stored.userId,
    audience: resource,
    clientId,
    scope: stored.scope,
    now: input.now ?? Date.now(),
    loadIdentity: input.loadIdentity
  });
}

function narrowScope(requested: string, original: string) {
  const next = normalizeScope(requested).split(/\s+/);
  const allowed = new Set(original.split(/\s+/));
  if (next.some((item) => !allowed.has(item))) {
    throw new OauthError("invalid_scope", "Refresh cannot expand scopes.");
  }
  return next.join(" ");
}

export async function exchangeRefreshToken(input: {
  form: FormData;
  issuer: string;
  configuredResource: string;
  store: OauthStore;
  fetchImpl?: typeof fetch;
  loadIdentity?: (userId: string) => Promise<{ email: string | null; emailVerified: boolean }>;
  now?: number;
}) {
  const clientId = formValue(input.form, "client_id") ?? "";
  const refreshToken = formValue(input.form, "refresh_token") ?? "";
  const resourceRaw = formValue(input.form, "resource") ?? "";
  if (formValue(input.form, "client_secret")) {
    throw new OauthError("invalid_client", "Public clients must not send a client secret.", 401);
  }
  if (!clientId || !refreshToken || !resourceRaw) {
    throw new OauthError("invalid_request", "refresh_token, resource, and client_id are required.");
  }
  const resource = exactResource(resourceRaw, input.configuredResource);
  if (!resource) throw new OauthError("invalid_target", "resource does not match this MCP server.");
  const client = await resolveOauthClient(clientId, input.store, input.fetchImpl);
  if (!client) throw new OauthError("invalid_client", "OAuth client is not registered.", 401);

  const now = input.now ?? Date.now();
  const oldHash = sha256Hex(refreshToken);
  const current = await input.store.consumeRefresh(oldHash, new Date(now));
  if (!current || current.clientId !== clientId || current.resource !== resource) {
    throw new OauthError("invalid_grant", "Refresh token is invalid.");
  }

  const requestedScope = formValue(input.form, "scope");
  const scope = requestedScope ? narrowScope(requestedScope, current.scope) : current.scope;
  const identity = input.loadIdentity ? await input.loadIdentity(current.userId).catch(() => null) : null;
  const tokens = await issueTokenSet({
    issuer: input.issuer,
    subject: current.userId,
    audience: resource,
    clientId,
    scope,
    now,
    includeIdToken: scope.split(/\s+/).includes("openid"),
    email: identity?.email,
    emailVerified: identity?.emailVerified
  });
  await input.store.saveRefresh({
    tokenHash: tokens.refreshTokenHash,
    userId: current.userId,
    clientId,
    resource,
    scope,
    expiresAt: new Date(now + REFRESH_TOKEN_TTL_SECONDS * 1000).toISOString(),
    revokedAt: null,
    replacedByHash: null
  });
  await input.store.linkReplacement(oldHash, tokens.refreshTokenHash);
  return tokenResponse(tokens);
}

export async function revokePresentedToken(input: {
  token: string;
  issuer: string;
  audience: string;
  store: OauthStore;
}) {
  if (input.token.split(".").length === 3) {
    try {
      const auth = await verifyAccessToken(input.token, {
        issuer: input.issuer,
        audience: input.audience,
        store: input.store
      });
      const payload = JSON.parse(Buffer.from(input.token.split(".")[1], "base64url").toString("utf8")) as { jti?: string; exp?: number };
      if (payload.jti && payload.exp) {
        await input.store.revokeJti(payload.jti, new Date(payload.exp * 1000).toISOString());
      }
      void auth;
    } catch {
      return;
    }
    return;
  }
  await input.store.revokeRefresh(sha256Hex(input.token));
}
