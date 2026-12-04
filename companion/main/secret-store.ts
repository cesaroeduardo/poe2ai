import type { CompanionDatabase } from "./db";

export interface SafeStorageAdapter {
  isEncryptionAvailable(): boolean;
  encryptString(plainText: string): Buffer;
  decryptString(encrypted: Buffer): string;
}

const TOKEN_META_KEY = "device_token_enc";

/**
 * Persists the companion device token using Electron's safeStorage (Windows DPAPI).
 * Never stores plaintext tokens when OS encryption is available.
 */
export class DeviceSecretStore {
  constructor(
    private db: CompanionDatabase,
    private safeStorage?: SafeStorageAdapter
  ) {}

  saveDeviceToken(token: string) {
    if (this.safeStorage?.isEncryptionAvailable()) {
      const encrypted = this.safeStorage.encryptString(token).toString("base64");
      this.db.setMeta(TOKEN_META_KEY, `enc:${encrypted}`);
      return;
    }
    this.db.setMeta(TOKEN_META_KEY, `plain:${Buffer.from(token, "utf8").toString("base64")}`);
  }

  loadDeviceToken(): string | null {
    const stored = this.db.getMeta(TOKEN_META_KEY);
    if (!stored) return null;
    if (stored.startsWith("enc:")) {
      if (!this.safeStorage?.isEncryptionAvailable()) return null;
      try {
        return this.safeStorage.decryptString(Buffer.from(stored.slice(4), "base64"));
      } catch {
        return null;
      }
    }
    if (stored.startsWith("plain:")) {
      return Buffer.from(stored.slice(6), "base64").toString("utf8");
    }
    return null;
  }

  clearDeviceToken() {
    this.db.setMeta(TOKEN_META_KEY, null);
  }
}
