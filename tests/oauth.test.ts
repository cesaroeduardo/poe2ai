import { createHash } from "crypto";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { exactResource, registerDynamicClient, resolveOauthClient } from "@/lib/mcp/oauth/clients";
import { createAuthorizationCode, exchangeAuthorizationCode, exchangeRefreshToken } from "@/lib/mcp/oauth/flow";
import { createMemoryOauthStore } from "@/lib/mcp/oauth/store";
import { issueTokenSet, verifyAccessToken } from "@/lib/mcp/oauth/tokens";
import { pkceS256, verifyPkce } from "@/lib/mcp/oauth/pkce";

const issuer = "http://localhost:3000";
const resource = `${issuer}/api/mcp`;
const redirectUri = "http://127.0.0.1:8787/callback";
const verifier = "a".repeat(50);

beforeAll(() => {
  process.env.ENCRYPTION_KEY = "test-encryption-key";
});

function challenge() {
  return createHash("sha256").update(verifier).digest("base64url");
}

async function registeredStore() {
  const store = createMemoryOauthStore();
  await store.saveClient({
    clientId: "cid",
    clientName: "Test",
    redirectUris: [redirectUri],
    tokenEndpointAuthMethod: "none",
    scope: "luminarch:read openid email profile"
  });
  return store;
}

describe("oauth", () => {
  it("binds the access token audience, subject, and expiry", async () => {
    const store = createMemoryOauthStore();
    const issued = await issueTokenSet({
      issuer,
      subject: "user-a",
      audience: resource,
      clientId: "cid",
      scope: "luminarch:read openid",
      includeIdToken: true,
      email: "user@example.com",
      emailVerified: true
    });
    const auth = await verifyAccessToken(issued.accessToken, { issuer, audience: resource, store });
    expect(auth.extra?.userId).toBe("user-a");
    expect(auth.scopes).toContain("luminarch:read");
    expect(auth.resource?.toString()).toBe(resource);
    await expect(verifyAccessToken(issued.accessToken, { issuer, audience: `${issuer}/other`, store })).rejects.toThrow();

    const expired = await issueTokenSet({
      issuer,
      subject: "user-a",
      audience: resource,
      clientId: "cid",
      scope: "luminarch:read",
      now: Date.now() - 2 * 60 * 60 * 1000
    });
    await expect(verifyAccessToken(expired.accessToken, { issuer, audience: resource, store })).rejects.toThrow();
  });

  it("verifies S256 PKCE and rejects a reused authorization code", async () => {
    expect(verifyPkce(verifier, pkceS256(verifier))).toBe(true);
    expect(verifyPkce(`${verifier}x`, challenge())).toBe(false);

    const store = await registeredStore();
    const location = await createAuthorizationCode({
      userId: "user-a",
      configuredResource: resource,
      issuer,
      store,
      request: {
        clientId: "cid",
        redirectUri,
        resource,
        scope: "luminarch:read openid",
        state: "state-1",
        codeChallenge: challenge(),
        codeChallengeMethod: "S256",
        responseType: "code"
      }
    });
    const code = new URL(location).searchParams.get("code");
    expect(new URL(location).searchParams.get("iss")).toBe(issuer);
    const form = new FormData();
    form.set("grant_type", "authorization_code");
    form.set("client_id", "cid");
    form.set("code", code ?? "");
    form.set("redirect_uri", redirectUri);
    form.set("code_verifier", verifier);
    form.set("resource", resource);
    const first = await exchangeAuthorizationCode({ form, issuer, configuredResource: resource, store });
    expect(first.access_token).toBeTruthy();
    await expect(exchangeAuthorizationCode({ form, issuer, configuredResource: resource, store })).rejects.toThrow(/invalid or already used/i);
  });

  it("rotates refresh tokens and revokes the replacement after reuse", async () => {
    const store = await registeredStore();
    const location = await createAuthorizationCode({
      userId: "user-a",
      configuredResource: resource,
      issuer,
      store,
      request: {
        clientId: "cid",
        redirectUri,
        resource,
        scope: "luminarch:read",
        state: null,
        codeChallenge: challenge(),
        codeChallengeMethod: "S256",
        responseType: "code"
      }
    });
    const code = new URL(location).searchParams.get("code") ?? "";
    const form = new FormData();
    form.set("client_id", "cid");
    form.set("code", code);
    form.set("redirect_uri", redirectUri);
    form.set("code_verifier", verifier);
    form.set("resource", resource);
    const first = await exchangeAuthorizationCode({ form, issuer, configuredResource: resource, store });

    const refreshForm = new FormData();
    refreshForm.set("grant_type", "refresh_token");
    refreshForm.set("client_id", "cid");
    refreshForm.set("refresh_token", first.refresh_token);
    refreshForm.set("resource", resource);
    const second = await exchangeRefreshToken({ form: refreshForm, issuer, configuredResource: resource, store });
    expect(second.refresh_token).not.toBe(first.refresh_token);

    const replay = new FormData();
    replay.set("client_id", "cid");
    replay.set("refresh_token", first.refresh_token);
    replay.set("resource", resource);
    await expect(exchangeRefreshToken({ form: replay, issuer, configuredResource: resource, store })).rejects.toThrow(/invalid/i);

    const child = new FormData();
    child.set("client_id", "cid");
    child.set("refresh_token", second.refresh_token);
    child.set("resource", resource);
    await expect(exchangeRefreshToken({ form: child, issuer, configuredResource: resource, store })).rejects.toThrow(/invalid/i);
  });

  it("rejects a redirect mismatch and a resource mismatch", async () => {
    const store = await registeredStore();
    const location = await createAuthorizationCode({
      userId: "user-a",
      configuredResource: resource,
      issuer,
      store,
      request: {
        clientId: "cid",
        redirectUri,
        resource,
        scope: "luminarch:read",
        state: null,
        codeChallenge: challenge(),
        codeChallengeMethod: "S256",
        responseType: "code"
      }
    });
    const code = new URL(location).searchParams.get("code") ?? "";
    const mismatch = new FormData();
    mismatch.set("client_id", "cid");
    mismatch.set("code", code);
    mismatch.set("redirect_uri", "http://127.0.0.1:9999/other");
    mismatch.set("code_verifier", verifier);
    mismatch.set("resource", resource);
    await expect(exchangeAuthorizationCode({ form: mismatch, issuer, configuredResource: resource, store })).rejects.toThrow(/not registered|invalid/i);

    const wrongResource = new FormData();
    wrongResource.set("client_id", "cid");
    wrongResource.set("code", "unused");
    wrongResource.set("redirect_uri", redirectUri);
    wrongResource.set("code_verifier", verifier);
    wrongResource.set("resource", `${resource}/extra`);
    await expect(exchangeAuthorizationCode({ form: wrongResource, issuer, configuredResource: resource, store })).rejects.toThrow(/resource/i);
  });

  it("does not fetch a CIMD document outside the allowlist", async () => {
    const fetchImpl = vi.fn();
    const store = createMemoryOauthStore();
    await expect(resolveOauthClient("https://evil.example/oauth/client.json", store, fetchImpl)).resolves.toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(exactResource(`${resource}/extra`, resource)).toBeNull();
    expect(exactResource(resource, resource)).toBe(resource);
  });

  it("rejects dynamic registration for non-https public redirects", async () => {
    const store = createMemoryOauthStore();
    await expect(
      registerDynamicClient({ redirect_uris: ["http://example.com/callback"] }, store)
    ).rejects.toThrow(/https/i);
    const client = await registerDynamicClient(
      { redirect_uris: ["https://chatgpt.com/connector_platform_oauth_redirect"], token_endpoint_auth_method: "none" },
      store
    );
    expect(client.tokenEndpointAuthMethod).toBe("none");
    expect(client.clientId.startsWith("mcp_")).toBe(true);
  });
});
