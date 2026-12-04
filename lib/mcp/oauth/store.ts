export type StoredOauthClient = {
  clientId: string;
  clientName: string | null;
  redirectUris: string[];
  tokenEndpointAuthMethod: "none";
  scope: string | null;
};

export type StoredAuthCode = {
  codeHash: string;
  userId: string;
  clientId: string;
  redirectUri: string;
  resource: string;
  scope: string;
  codeChallenge: string;
  expiresAt: string;
};

export type StoredRefreshToken = {
  tokenHash: string;
  userId: string;
  clientId: string;
  resource: string;
  scope: string;
  expiresAt: string;
  revokedAt: string | null;
  replacedByHash: string | null;
};

export interface OauthStore {
  saveClient(client: StoredOauthClient): Promise<void>;
  getClient(clientId: string): Promise<StoredOauthClient | null>;
  saveCode(code: StoredAuthCode): Promise<void>;
  consumeCode(codeHash: string, now?: Date): Promise<StoredAuthCode | null>;
  saveRefresh(token: StoredRefreshToken): Promise<void>;
  consumeRefresh(tokenHash: string, now?: Date): Promise<StoredRefreshToken | null>;
  linkReplacement(oldHash: string, newHash: string): Promise<void>;
  revokeRefresh(tokenHash: string, now?: Date): Promise<void>;
  revokeJti(jti: string, expiresAt: string): Promise<void>;
  isJtiRevoked(jti: string, now?: Date): Promise<boolean>;
}

export function createMemoryOauthStore(): OauthStore {
  const clients = new Map<string, StoredOauthClient>();
  const codes = new Map<string, StoredAuthCode & { consumedAt: string | null }>();
  const refreshes = new Map<string, StoredRefreshToken>();
  const revoked = new Map<string, string>();

  return {
    async saveClient(client) {
      clients.set(client.clientId, client);
    },
    async getClient(clientId) {
      return clients.get(clientId) ?? null;
    },
    async saveCode(code) {
      codes.set(code.codeHash, { ...code, consumedAt: null });
    },
    async consumeCode(codeHash, now = new Date()) {
      const row = codes.get(codeHash);
      if (!row || row.consumedAt || new Date(row.expiresAt).getTime() <= now.getTime()) return null;
      row.consumedAt = now.toISOString();
      return row;
    },
    async saveRefresh(token) {
      refreshes.set(token.tokenHash, { ...token });
    },
    async consumeRefresh(tokenHash, now = new Date()) {
      const existing = refreshes.get(tokenHash);
      if (!existing) return null;
      if (existing.revokedAt) {
        if (existing.replacedByHash) {
          const child = refreshes.get(existing.replacedByHash);
          if (child && !child.revokedAt) child.revokedAt = now.toISOString();
        }
        return null;
      }
      if (new Date(existing.expiresAt).getTime() <= now.getTime()) return null;
      existing.revokedAt = now.toISOString();
      return { ...existing };
    },
    async linkReplacement(oldHash, newHash) {
      const existing = refreshes.get(oldHash);
      if (existing) existing.replacedByHash = newHash;
    },
    async revokeRefresh(tokenHash, now = new Date()) {
      const existing = refreshes.get(tokenHash);
      if (existing && !existing.revokedAt) existing.revokedAt = now.toISOString();
    },
    async revokeJti(jti, expiresAt) {
      revoked.set(jti, expiresAt);
    },
    async isJtiRevoked(jti, now = new Date()) {
      const expiresAt = revoked.get(jti);
      if (!expiresAt) return false;
      if (new Date(expiresAt).getTime() <= now.getTime()) {
        revoked.delete(jti);
        return false;
      }
      return true;
    }
  };
}
