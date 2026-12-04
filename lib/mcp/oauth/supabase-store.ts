import { isMockMode } from "@/lib/ggg/mock";
import { createMemoryOauthStore, type OauthStore, type StoredAuthCode, type StoredOauthClient, type StoredRefreshToken } from "@/lib/mcp/oauth/store";
import { createServiceClient } from "@/lib/supabase/server";

const mockStore = createMemoryOauthStore();

function logStoreError(scope: string, error: { code?: string } | null) {
  console.error(`mcp oauth store ${scope}`, error?.code ?? "unknown");
}

function mapClient(row: {
  client_id: string;
  client_name: string | null;
  redirect_uris: string[];
  token_endpoint_auth_method: "none";
  scope: string | null;
}): StoredOauthClient {
  return {
    clientId: row.client_id,
    clientName: row.client_name,
    redirectUris: row.redirect_uris,
    tokenEndpointAuthMethod: "none",
    scope: row.scope
  };
}

function mapCode(row: {
  code_hash: string;
  user_id: string;
  client_id: string;
  redirect_uri: string;
  resource: string;
  scope: string;
  code_challenge: string;
  expires_at: string;
}): StoredAuthCode {
  return {
    codeHash: row.code_hash,
    userId: row.user_id,
    clientId: row.client_id,
    redirectUri: row.redirect_uri,
    resource: row.resource,
    scope: row.scope,
    codeChallenge: row.code_challenge,
    expiresAt: row.expires_at
  };
}

function mapRefresh(row: {
  token_hash: string;
  user_id: string;
  client_id: string;
  resource: string;
  scope: string;
  expires_at: string;
  revoked_at: string | null;
  replaced_by_hash: string | null;
}): StoredRefreshToken {
  return {
    tokenHash: row.token_hash,
    userId: row.user_id,
    clientId: row.client_id,
    resource: row.resource,
    scope: row.scope,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
    replacedByHash: row.replaced_by_hash
  };
}

export function createSupabaseOauthStore(): OauthStore {
  const supabase = createServiceClient();

  return {
    async saveClient(client) {
      const { error } = await supabase.from("mcp_oauth_clients").insert({
        client_id: client.clientId,
        client_name: client.clientName,
        redirect_uris: client.redirectUris,
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
        scope: client.scope
      });
      if (error) {
        logStoreError("saveClient", error);
        throw new Error("Unable to register OAuth client");
      }
    },
    async getClient(clientId) {
      const { data, error } = await supabase
        .from("mcp_oauth_clients")
        .select("client_id, client_name, redirect_uris, token_endpoint_auth_method, scope")
        .eq("client_id", clientId)
        .maybeSingle();
      if (error) {
        logStoreError("getClient", error);
        throw new Error("Unable to load OAuth client");
      }
      return data ? mapClient(data) : null;
    },
    async saveCode(code) {
      const { error } = await supabase.from("mcp_oauth_codes").insert({
        code_hash: code.codeHash,
        user_id: code.userId,
        client_id: code.clientId,
        redirect_uri: code.redirectUri,
        resource: code.resource,
        scope: code.scope,
        code_challenge: code.codeChallenge,
        expires_at: code.expiresAt
      });
      if (error) {
        logStoreError("saveCode", error);
        throw new Error("Unable to store authorization code");
      }
    },
    async consumeCode(codeHash, now = new Date()) {
      const { data, error } = await supabase
        .from("mcp_oauth_codes")
        .update({ consumed_at: now.toISOString() })
        .eq("code_hash", codeHash)
        .is("consumed_at", null)
        .gt("expires_at", now.toISOString())
        .select("code_hash, user_id, client_id, redirect_uri, resource, scope, code_challenge, expires_at")
        .maybeSingle();
      if (error) {
        logStoreError("consumeCode", error);
        throw new Error("Unable to consume authorization code");
      }
      return data ? mapCode(data) : null;
    },
    async saveRefresh(token) {
      const { error } = await supabase.from("mcp_oauth_refresh_tokens").insert({
        token_hash: token.tokenHash,
        user_id: token.userId,
        client_id: token.clientId,
        resource: token.resource,
        scope: token.scope,
        expires_at: token.expiresAt,
        revoked_at: token.revokedAt,
        replaced_by_hash: token.replacedByHash
      });
      if (error) {
        logStoreError("saveRefresh", error);
        throw new Error("Unable to store refresh token");
      }
    },
    async consumeRefresh(tokenHash, now = new Date()) {
      const { data: existing, error: readError } = await supabase
        .from("mcp_oauth_refresh_tokens")
        .select("token_hash, user_id, client_id, resource, scope, expires_at, revoked_at, replaced_by_hash")
        .eq("token_hash", tokenHash)
        .maybeSingle();
      if (readError) {
        logStoreError("consumeRefresh", readError);
        throw new Error("Unable to load refresh token");
      }
      if (!existing) return null;
      if (existing.revoked_at) {
        if (existing.replaced_by_hash) {
          await supabase
            .from("mcp_oauth_refresh_tokens")
            .update({ revoked_at: now.toISOString() })
            .eq("token_hash", existing.replaced_by_hash)
            .is("revoked_at", null);
        }
        return null;
      }
      if (new Date(existing.expires_at).getTime() <= now.getTime()) return null;
      const { data, error } = await supabase
        .from("mcp_oauth_refresh_tokens")
        .update({ revoked_at: now.toISOString() })
        .eq("token_hash", tokenHash)
        .is("revoked_at", null)
        .gt("expires_at", now.toISOString())
        .select("token_hash, user_id, client_id, resource, scope, expires_at, revoked_at, replaced_by_hash")
        .maybeSingle();
      if (error) {
        logStoreError("consumeRefresh", error);
        throw new Error("Unable to rotate refresh token");
      }
      return data ? mapRefresh(data) : null;
    },
    async linkReplacement(oldHash, newHash) {
      const { error } = await supabase
        .from("mcp_oauth_refresh_tokens")
        .update({ replaced_by_hash: newHash })
        .eq("token_hash", oldHash);
      if (error) logStoreError("linkReplacement", error);
    },
    async revokeRefresh(tokenHash, now = new Date()) {
      const { error } = await supabase
        .from("mcp_oauth_refresh_tokens")
        .update({ revoked_at: now.toISOString() })
        .eq("token_hash", tokenHash)
        .is("revoked_at", null);
      if (error) logStoreError("revokeRefresh", error);
    },
    async revokeJti(jti, expiresAt) {
      const { error } = await supabase.from("mcp_oauth_revocations").upsert({ jti, expires_at: expiresAt });
      if (error) {
        logStoreError("revokeJti", error);
        throw new Error("Unable to revoke access token");
      }
    },
    async isJtiRevoked(jti, now = new Date()) {
      const { data, error } = await supabase
        .from("mcp_oauth_revocations")
        .select("jti, expires_at")
        .eq("jti", jti)
        .maybeSingle();
      if (error) {
        logStoreError("isJtiRevoked", error);
        throw new Error("Unable to check token revocation");
      }
      if (!data) return false;
      return new Date(data.expires_at).getTime() > now.getTime();
    }
  };
}

export function getOauthStore() {
  if (isMockMode()) return mockStore;
  return createSupabaseOauthStore();
}
