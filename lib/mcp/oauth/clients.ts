import { checkResourceAllowed } from "@modelcontextprotocol/sdk/shared/auth-utils.js";
import { OAUTH_SCOPES, type OauthScope } from "@/lib/mcp/constants";
import { randomToken } from "@/lib/mcp/oauth/pkce";
import type { OauthStore, StoredOauthClient } from "@/lib/mcp/oauth/store";

export class OauthError extends Error {
  constructor(
    public oauthError: string,
    description: string,
    public status = 400
  ) {
    super(description);
    this.name = "OauthError";
  }
}

const cimdCache = new Map<string, { client: StoredOauthClient; expiresAt: number }>();

export function resetCimdCache() {
  cimdCache.clear();
}

export function isAllowedRedirectUri(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.username || url.password || url.hash) return false;
  if (url.protocol === "https:") return true;
  const loopback = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
  return url.protocol === "http:" && loopback;
}

export function redirectUriAllowed(requested: string, registered: string[]) {
  return registered.some((item) => item === requested);
}

export function normalizeScope(requested: string | null | undefined) {
  const source = requested && requested.trim() ? requested : OAUTH_SCOPES.join(" ");
  const parts = [...new Set(source.split(/\s+/).filter(Boolean))];
  const unknown = parts.filter((scope) => !(OAUTH_SCOPES as readonly string[]).includes(scope));
  if (unknown.length) {
    throw new OauthError("invalid_scope", "One or more scopes are not supported.");
  }
  if (!parts.length) {
    throw new OauthError("invalid_scope", "At least one supported scope is required.");
  }
  return parts.join(" ");
}

export function scopeAllows(scope: string, required: OauthScope) {
  return scope.split(/\s+/).includes(required);
}

export function exactResource(requested: string, configured: string) {
  let requestedUrl: URL;
  let configuredUrl: URL;
  try {
    requestedUrl = new URL(requested);
    configuredUrl = new URL(configured);
  } catch {
    return null;
  }
  if (requestedUrl.username || requestedUrl.password || requestedUrl.hash) return null;
  if (requestedUrl.protocol !== "https:" && requestedUrl.hostname !== "localhost" && requestedUrl.hostname !== "127.0.0.1") {
    return null;
  }
  if (!checkResourceAllowed({ requestedResource: requestedUrl, configuredResource: configuredUrl })) return null;
  const requestedPath = requestedUrl.pathname.replace(/\/+$/, "") || "/";
  const configuredPath = configuredUrl.pathname.replace(/\/+$/, "") || "/";
  if (requestedUrl.origin !== configuredUrl.origin || requestedPath !== configuredPath) return null;
  return `${configuredUrl.origin}${configuredPath}`;
}

export function cimdHostAllowlist() {
  const extra = (process.env.MCP_OAUTH_CIMD_HOST_ALLOWLIST ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return ["chatgpt.com", "chat.openai.com", ...extra];
}

export function isSafeCimdUrl(value: string, allowlist = cimdHostAllowlist()) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.hash) return false;
  if (url.port && url.port !== "443") return false;
  const host = url.hostname.toLowerCase();
  return allowlist.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

export function configuredPublicClient(clientId: string): StoredOauthClient | null {
  const expected = process.env.MCP_OAUTH_PUBLIC_CLIENT_ID;
  if (!expected || clientId !== expected) return null;
  const redirectUris = (process.env.MCP_OAUTH_PUBLIC_CLIENT_REDIRECT_URIS ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (!redirectUris.length || !redirectUris.every(isAllowedRedirectUri)) return null;
  return {
    clientId,
    clientName: "Luminarch public client",
    redirectUris,
    tokenEndpointAuthMethod: "none",
    scope: OAUTH_SCOPES.join(" ")
  };
}

export async function fetchCimdClient(clientId: string, fetchImpl: typeof fetch = fetch): Promise<StoredOauthClient | null> {
  if (!isSafeCimdUrl(clientId)) return null;
  const cached = cimdCache.get(clientId);
  if (cached && cached.expiresAt > Date.now()) return cached.client;

  let response: Response;
  try {
    response = await fetchImpl(clientId, {
      redirect: "error",
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(5000)
    });
  } catch {
    return null;
  }
  if (!response.ok) return null;
  const text = await response.text();
  if (text.length > 65_536) return null;

  let document: Record<string, unknown>;
  try {
    const parsed = JSON.parse(text) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    document = parsed as Record<string, unknown>;
  } catch {
    return null;
  }

  if (document.client_id !== clientId) return null;
  const redirectUris = Array.isArray(document.redirect_uris)
    ? document.redirect_uris.filter((item): item is string => typeof item === "string")
    : [];
  if (!redirectUris.length || !redirectUris.every(isAllowedRedirectUri)) return null;

  const methods = Array.isArray(document.token_endpoint_auth_methods_supported)
    ? document.token_endpoint_auth_methods_supported
    : document.token_endpoint_auth_method
      ? [document.token_endpoint_auth_method]
      : ["none"];
  if (!methods.includes("none")) return null;

  const client: StoredOauthClient = {
    clientId,
    clientName: typeof document.client_name === "string" ? document.client_name.slice(0, 200) : "CIMD client",
    redirectUris,
    tokenEndpointAuthMethod: "none",
    scope: null
  };
  cimdCache.set(clientId, { client, expiresAt: Date.now() + 5 * 60 * 1000 });
  return client;
}

export async function resolveOauthClient(clientId: string, store: OauthStore, fetchImpl?: typeof fetch) {
  const configured = configuredPublicClient(clientId);
  if (configured) return configured;
  const stored = await store.getClient(clientId);
  if (stored) return stored;
  if (clientId.startsWith("https://")) return fetchCimdClient(clientId, fetchImpl);
  return null;
}

export async function registerDynamicClient(body: unknown, store: OauthStore) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new OauthError("invalid_client_metadata", "Request body must be a JSON object.");
  }
  const record = body as Record<string, unknown>;
  const redirects = record.redirect_uris;
  if (!Array.isArray(redirects) || redirects.length < 1 || redirects.length > 10) {
    throw new OauthError("invalid_client_metadata", "redirect_uris must contain 1 to 10 URIs.");
  }
  if (!redirects.every((item) => typeof item === "string" && isAllowedRedirectUri(item))) {
    throw new OauthError("invalid_client_metadata", "redirect_uris must be https, or http on localhost.");
  }
  if (record.token_endpoint_auth_method && record.token_endpoint_auth_method !== "none") {
    throw new OauthError("invalid_client_metadata", "Only public clients with token_endpoint_auth_method none are supported.");
  }
  if (
    record.grant_types &&
    (!Array.isArray(record.grant_types) ||
      record.grant_types.some((item) => item !== "authorization_code" && item !== "refresh_token"))
  ) {
    throw new OauthError("invalid_client_metadata", "grant_types are not supported.");
  }
  if (record.response_types && (!Array.isArray(record.response_types) || record.response_types.some((item) => item !== "code"))) {
    throw new OauthError("invalid_client_metadata", "Only the code response type is supported.");
  }

  let scope = OAUTH_SCOPES.join(" ");
  if (typeof record.scope === "string") {
    try {
      scope = normalizeScope(record.scope);
    } catch {
      throw new OauthError("invalid_client_metadata", "scope contains an unsupported value.");
    }
  }

  const client: StoredOauthClient = {
    clientId: `mcp_${randomToken(18)}`,
    clientName: typeof record.client_name === "string" ? record.client_name.slice(0, 200) : null,
    redirectUris: redirects as string[],
    tokenEndpointAuthMethod: "none",
    scope
  };
  await store.saveClient(client);
  return client;
}
