import { randomUUID } from "node:crypto";
import type { ConflictNotice } from "../shared/types";
import type { CachedArea, CompanionDatabase } from "./db";
import type { DeviceSecretStore } from "./secret-store";

const BACKOFF_MS = [5_000, 15_000, 60_000, 300_000, 600_000];
const EVENT_DEBOUNCE_MS = 2_000;
const PERIODIC_POLL_MS = 30_000;

export type SyncState = {
  syncing: boolean;
  lastSyncAt: string | null;
  lastError: string | null;
  nextRetryAt: string | null;
  revoked: boolean;
  conflicts: ConflictNotice[];
};

type FetchLike = typeof fetch;

export class SyncEngine {
  private debounceTimer: NodeJS.Timeout | null = null;
  private periodicTimer: NodeJS.Timeout | null = null;
  private retryTimer: NodeJS.Timeout | null = null;
  private consecutiveFailures = 0;
  private inFlight = false;
  private state: SyncState = {
    syncing: false,
    lastSyncAt: null,
    lastError: null,
    nextRetryAt: null,
    revoked: false,
    conflicts: []
  };

  constructor(
    private db: CompanionDatabase,
    private secrets: DeviceSecretStore,
    private appVersion: string,
    private onStateChange: () => void,
    private fetchFn: FetchLike = fetch
  ) {}

  getState(): SyncState {
    return { ...this.state, conflicts: [...this.state.conflicts] };
  }

  start() {
    this.stop();
    this.periodicTimer = setInterval(() => {
      if (this.db.countOutbox() > 0 && !this.state.revoked) {
        void this.syncNow();
      }
    }, PERIODIC_POLL_MS);
    void this.syncNow();
  }

  stop() {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    if (this.periodicTimer) clearInterval(this.periodicTimer);
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.debounceTimer = null;
    this.periodicTimer = null;
    this.retryTimer = null;
  }

  scheduleAfterEvent() {
    if (this.state.revoked) return;
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      void this.syncNow();
    }, EVENT_DEBOUNCE_MS);
  }

  resetRevokedState() {
    this.state.revoked = false;
    this.state.lastError = null;
    this.consecutiveFailures = 0;
    this.state.nextRetryAt = null;
    this.onStateChange();
  }

  async syncNow(): Promise<{ ok: boolean; error?: string }> {
    if (this.inFlight) return { ok: true };
    const deviceToken = this.secrets.loadDeviceToken();
    const deviceId = this.db.getMeta("device_id");
    if (!deviceToken || !deviceId) {
      return { ok: false, error: "Not linked" };
    }

    this.inFlight = true;
    this.state.syncing = true;
    this.onStateChange();

    const ops = this.db.getOutboxBatch(100);
    const settings = this.db.getSettings();
    const apiBase = settings.apiBaseUrl.replace(/\/+$/, "");
    const cursor = this.db.getMeta("sync_cursor");

    try {
      const response = await this.fetchFn(`${apiBase}/api/companion/sync`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${deviceToken}`
        },
        body: JSON.stringify({
          deviceId,
          appVersion: this.appVersion,
          cursor,
          ops: ops.map((row) => ({
            opId: row.opId,
            entity: row.entity,
            op: row.op,
            ...(row.baseRevision !== null ? { baseRevision: row.baseRevision } : {}),
            payload: row.payload
          }))
        })
      });

      if (response.status === 401) {
        this.state.revoked = true;
        this.state.lastError = "Dispositivo revogado ou token inválido. Vincule novamente no dashboard.";
        this.state.nextRetryAt = null;
        return { ok: false, error: this.state.lastError };
      }

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        throw new Error(`HTTP ${response.status}${text ? `: ${text.slice(0, 120)}` : ""}`);
      }

      const data = (await response.json()) as {
        results?: Array<{
          opId: string;
          result: "applied" | "duplicate" | "conflict" | "rejected";
          error?: string;
          server?: { revision: number; payload: Record<string, unknown> };
        }>;
        changes?: {
          characters?: Record<string, unknown>[];
          gear?: Record<string, unknown>[];
          bonusProgress?: Array<{ bonusId: string; done: boolean; updatedAt: string }>;
        };
        nextCursor?: string;
        catalogVersion?: string;
      };

      const opById = new Map(ops.map((o) => [o.opId, o]));
      const doneOpIds: string[] = [];

      for (const res of data.results ?? []) {
        const original = opById.get(res.opId);
        if (res.result === "applied" || res.result === "duplicate") {
          doneOpIds.push(res.opId);
        } else if (res.result === "conflict" && original) {
          doneOpIds.push(res.opId);
          if (original.entity === "character" && res.server?.payload) {
            this.db.applyServerCharacter(res.server.payload);
          } else if (original.entity === "gear" && res.server?.payload) {
            this.db.applyServerGear(res.server.payload);
          }
          const conflictEntity: ConflictNotice["entity"] =
            original.entity === "gear" ? "gear" : "character";
          this.state.conflicts = [
            {
              id: randomUUID(),
              entity: conflictEntity,
              message: `Conflito em ${original.entity}: versão mais recente do servidor aplicada; cópia local guardada no histórico.`,
              losingSnapshot: original.payload,
              at: new Date().toISOString()
            },
            ...this.state.conflicts
          ].slice(0, 10);
        } else if (res.result === "rejected") {
          doneOpIds.push(res.opId);
          this.state.lastError = res.error ?? "Operação rejeitada pelo servidor.";
        }
      }

      if (doneOpIds.length > 0) {
        this.db.removeOutboxOps(doneOpIds);
      }

      for (const char of data.changes?.characters ?? []) {
        this.db.applyServerCharacter(char);
      }
      for (const item of data.changes?.gear ?? []) {
        this.db.applyServerGear(item);
      }

      if (data.nextCursor) {
        this.db.setMeta("sync_cursor", data.nextCursor);
      }

      const localCatalogVersion = this.db.getMeta("catalog_version");
      if (data.catalogVersion && data.catalogVersion !== localCatalogVersion) {
        await this.refreshCatalogAreas(apiBase, deviceToken);
      }

      this.consecutiveFailures = 0;
      this.state.lastSyncAt = new Date().toISOString();
      this.state.lastError = null;
      this.state.nextRetryAt = null;
      this.state.revoked = false;

      return { ok: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha de rede ao sincronizar.";
      if (ops.length > 0) {
        this.db.markOutboxFailure(
          ops.map((o) => o.opId),
          message
        );
      }
      this.consecutiveFailures += 1;
      const delayMs = BACKOFF_MS[Math.min(this.consecutiveFailures - 1, BACKOFF_MS.length - 1)];
      this.state.lastError = message;
      this.state.nextRetryAt = new Date(Date.now() + delayMs).toISOString();
      this.scheduleRetry(delayMs);
      return { ok: false, error: message };
    } finally {
      this.inFlight = false;
      this.state.syncing = false;
      this.onStateChange();
    }
  }

  private scheduleRetry(delayMs: number) {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (!this.state.revoked && this.db.countOutbox() > 0) {
        void this.syncNow();
      }
    }, delayMs);
  }

  private async refreshCatalogAreas(apiBase: string, deviceToken: string) {
    try {
      const res = await this.fetchFn(`${apiBase}/api/companion/catalog/areas`, {
        headers: { Authorization: `Bearer ${deviceToken}` }
      });
      if (!res.ok) return;
      const data = (await res.json()) as { catalogVersion?: string; areas?: CachedArea[] };
      if (data.catalogVersion && Array.isArray(data.areas) && data.areas.length > 0) {
        this.db.replaceCachedAreas(data.catalogVersion, data.areas);
      }
    } catch {
      // Non-fatal: keep existing local seed areas until next sync.
    }
  }
}
