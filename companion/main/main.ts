import { app, BrowserWindow, clipboard, dialog, ipcMain, safeStorage, shell } from "electron";
import os from "node:os";
import path from "node:path";
import areasSeed from "../vendor/guia/areas-seed.json";
import { parseCompanionItem } from "../shared/item-adapter";
import type {
  CompanionAuthInput,
  CompanionCopiedItem,
  CompanionSettings,
  CompanionSlot,
  CompanionSnapshot,
  CreateOrUpdateCharacterInput
} from "../shared/types";
import { PassiveClipboardWatcher } from "./clipboard-watcher";
import { CompanionDatabase, type CachedArea } from "./db";
import { runGggPublicOAuth } from "./ggg-oauth";
import { DeviceSecretStore } from "./secret-store";
import { SyncEngine } from "./sync-engine";

// Reused MIT-credited modules from zahduk/guia-do-exilado (see companion/vendor/guia/LICENSE & NOTICE.md)
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { LogWatcher } = require("../../vendor/guia/log-watcher.cjs") as {
  LogWatcher: new (emit: (ev: Record<string, unknown>) => void) => {
    start(file: string | null): void;
    stop(): void;
    setCharacter(name: string): void;
  };
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { findClientLogs } = require("../../vendor/guia/poe-paths.cjs") as {
  findClientLogs(): Array<{ file: string; mtime: number; size: number }>;
};

let mainWindow: BrowserWindow | null = null;
let db: CompanionDatabase;
let secrets: DeviceSecretStore;
let syncEngine: SyncEngine;
let logWatcher: InstanceType<typeof LogWatcher>;
let clipWatcher: PassiveClipboardWatcher;

let logStatus = {
  file: null as string | null,
  ok: false,
  error: null as string | null,
  hasObservedArea: false
};
let lastItem: CompanionCopiedItem | null = null;

function buildSnapshot(): CompanionSnapshot {
  const settings = db.getSettings();
  const syncState = syncEngine.getState();
  const deviceId = db.getMeta("device_id");
  const userId = db.getMeta("user_id");
  const userEmail = db.getMeta("user_email");
  const hasToken = Boolean(secrets.loadDeviceToken());

  return {
    appVersion: app.getVersion(),
    logStatus: { ...logStatus },
    linkStatus: {
      linked: Boolean(deviceId && hasToken && !syncState.revoked),
      deviceId,
      userId,
      email: userEmail,
      revoked: syncState.revoked
    },
    gggStatus: {
      authenticated: Boolean(db.getMeta("ggg_account_id") || db.getMeta("ggg_account_name")),
      accountName: db.getMeta("ggg_account_name"),
      accountId: db.getMeta("ggg_account_id")
    },
    syncStatus: {
      pendingOps: db.countOutbox(),
      syncing: syncState.syncing,
      lastSyncAt: syncState.lastSyncAt,
      lastError: syncState.lastError,
      nextRetryAt: syncState.nextRetryAt,
      catalogVersion: db.getMeta("catalog_version")
    },
    activeCharacter: db.getActiveCharacter(),
    characters: db.listCharacters(),
    lastArea: db.getLastArea(),
    lastItem,
    conflicts: syncState.conflicts,
    settings
  };
}

function broadcastSnapshot() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send("companion:snapshot", buildSnapshot());
}

function parseLogTimeToIso(rawTime: unknown): string {
  if (typeof rawTime === "string" && /^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}$/.test(rawTime)) {
    const iso = rawTime.replace(/\//g, "-").replace(" ", "T");
    const parsed = new Date(iso);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
}

function handleLogEvent(ev: Record<string, unknown>) {
  const type = String(ev.type ?? "");
  if (type === "status") {
    logStatus = {
      ...logStatus,
      file: (ev.file as string | null) ?? null,
      ok: Boolean(ev.ok),
      error: (ev.error as string | null) ?? null
    };
    broadcastSnapshot();
    return;
  }

  const settings = db.getSettings();
  const occurredAt = parseLogTimeToIso(ev.time);

  if (type === "area" && typeof ev.areaId === "string") {
    const areaLevel = typeof ev.areaLevel === "number" ? ev.areaLevel : null;
    logStatus.hasObservedArea = true;
    if (settings.sendAreaHistory) {
      db.recordAreaEvent({
        areaId: ev.areaId,
        areaLevel,
        eventType: "area",
        characterName: db.getActiveCharacter()?.name ?? null,
        occurredAt,
        enqueueSync: true
      });
    } else {
      db.recordStateOnly({
        areaId: ev.areaId,
        areaLevel,
        observedAt: occurredAt
      });
    }
    syncEngine.scheduleAfterEvent();
    broadcastSnapshot();
    return;
  }

  if (type === "level" && typeof ev.character === "string" && typeof ev.level === "number") {
    const active = db.getActiveCharacter();
    if (active && active.name.toLowerCase() === ev.character.toLowerCase()) {
      db.upsertCharacter({
        id: active.id,
        name: active.name,
        class: typeof ev.className === "string" ? ev.className : active.class,
        level: ev.level,
        isActive: true
      });
    }
    if (!ev.initial) {
      db.recordAreaEvent({
        areaId: db.getLastArea()?.areaId ?? "",
        areaLevel: ev.level,
        eventType: "level",
        characterName: ev.character,
        occurredAt,
        enqueueSync: settings.sendAreaHistory
      });
      syncEngine.scheduleAfterEvent();
    }
    broadcastSnapshot();
    return;
  }

  if (type === "death" && !ev.initial) {
    if (settings.sendDeaths) {
      db.recordAreaEvent({
        areaId: db.getLastArea()?.areaId ?? "",
        areaLevel: db.getLastArea()?.areaLevel ?? null,
        eventType: "death",
        characterName: typeof ev.character === "string" ? ev.character : null,
        occurredAt,
        enqueueSync: true
      });
      syncEngine.scheduleAfterEvent();
      broadcastSnapshot();
    }
  }
}

function startWatchingLog(customPath?: string | null) {
  let target = customPath ?? db.getSettings().clientLogPath;
  if (!target) {
    const detected = findClientLogs();
    if (detected.length > 0) {
      target = detected[0].file;
      db.updateSettings({ clientLogPath: target });
    }
  }
  logStatus.hasObservedArea = Boolean(db.getLastArea());
  logWatcher.start(target ?? null);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 520,
    height: 780,
    minWidth: 440,
    minHeight: 600,
    title: "Luminarch Companion",
    backgroundColor: "#050303",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    void mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    const rendererIndex = path.join(__dirname, "../../dist-renderer/index.html");
    void mainWindow.loadFile(rendererIndex);
  }
}

function registerIpc() {
  ipcMain.handle("companion:get-snapshot", () => buildSnapshot());

  ipcMain.handle("companion:detect-log", () => {
    const candidates = findClientLogs().map((c) => c.file);
    const found = candidates[0] ?? null;
    if (found) {
      db.updateSettings({ clientLogPath: found });
      startWatchingLog(found);
    }
    broadcastSnapshot();
    return { found, candidates };
  });

  ipcMain.handle("companion:pick-log", async () => {
    const result = await dialog.showOpenDialog({
      title: "Selecionar Client.txt do Path of Exile 2",
      filters: [{ name: "Client Log", extensions: ["txt"] }],
      properties: ["openFile"]
    });
    if (result.canceled || !result.filePaths[0]) {
      return { selected: null };
    }
    const selected = result.filePaths[0];
    db.updateSettings({ clientLogPath: selected });
    startWatchingLog(selected);
    broadcastSnapshot();
    return { selected };
  });

  ipcMain.handle("companion:auth-password", async (_event, input: CompanionAuthInput) => {
    const settings = db.getSettings();
    const apiBase = settings.apiBaseUrl.replace(/\/+$/, "");
    try {
      const res = await fetch(`${apiBase}/api/companion/auth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: input.mode,
          email: input.email.trim(),
          password: input.password,
          deviceName: os.hostname(),
          appVersion: app.getVersion()
        })
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        return { ok: false, error: String(data.error ?? "Não foi possível entrar na conta.") };
      }
      if (data.needsEmailConfirmation) {
        return {
          ok: true,
          needsEmailConfirmation: true,
          message: String(data.message ?? "Conta criada! Confirme seu e-mail e depois faça login.")
        };
      }
      if (typeof data.deviceToken !== "string" || typeof data.deviceId !== "string") {
        return { ok: false, error: "Resposta inválida do servidor ao vincular dispositivo." };
      }

      secrets.saveDeviceToken(data.deviceToken);
      db.setMeta("device_id", data.deviceId);
      db.setMeta("user_id", typeof data.userId === "string" ? data.userId : null);
      db.setMeta("user_email", typeof data.email === "string" ? data.email : input.email.trim());
      syncEngine.resetRevokedState();
      void syncEngine.syncNow();
      broadcastSnapshot();
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "Erro de rede ao conectar ao servidor."
      };
    }
  });

  ipcMain.handle("companion:link-code", async (_event, code: string) => {
    const settings = db.getSettings();
    const apiBase = settings.apiBaseUrl.replace(/\/+$/, "");
    try {
      const res = await fetch(`${apiBase}/api/companion/link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          deviceName: os.hostname(),
          appVersion: app.getVersion()
        })
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok || typeof data.deviceToken !== "string" || typeof data.deviceId !== "string") {
        return { ok: false, error: String(data.error ?? "Código inválido ou expirado.") };
      }

      secrets.saveDeviceToken(data.deviceToken);
      db.setMeta("device_id", data.deviceId);
      db.setMeta("user_id", typeof data.userId === "string" ? data.userId : null);
      syncEngine.resetRevokedState();
      void syncEngine.syncNow();
      broadcastSnapshot();
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "Erro de rede ao vincular dispositivo."
      };
    }
  });

  ipcMain.handle("companion:ggg-oauth", async () => {
    const settings = db.getSettings();
    const result = await runGggPublicOAuth({
      publicClientId: settings.gggPublicClientId,
      apiBaseUrl: settings.apiBaseUrl,
      deviceName: os.hostname(),
      appVersion: app.getVersion(),
      openExternal: (url) => shell.openExternal(url)
    });

    if (!result.ok) {
      return { ok: false, error: result.error };
    }

    db.setMeta("ggg_account_id", result.gggAccount.id);
    db.setMeta("ggg_account_name", result.gggAccount.name);

    if (result.linked) {
      secrets.saveDeviceToken(result.deviceToken);
      db.setMeta("device_id", result.deviceId);
      db.setMeta("user_id", result.userId);
      syncEngine.resetRevokedState();
      void syncEngine.syncNow();
      broadcastSnapshot();
      return { ok: true, linked: true, message: "Conta GGG autenticada e PC vinculado ao Luminarch!" };
    }

    broadcastSnapshot();
    return { ok: true, linked: false, message: result.message };
  });

  ipcMain.handle("companion:unlink", () => {
    secrets.clearDeviceToken();
    db.setMeta("device_id", null);
    db.setMeta("user_id", null);
    db.setMeta("user_email", null);
    db.setMeta("sync_cursor", null);
    syncEngine.resetRevokedState();
    broadcastSnapshot();
    return { ok: true };
  });

  ipcMain.handle("companion:sync-now", () => syncEngine.syncNow());

  ipcMain.handle("companion:save-character", (_event, input: CreateOrUpdateCharacterInput) => {
    if (!input.name?.trim()) {
      return { ok: false, error: "Informe o nome do personagem." };
    }
    const char = db.upsertCharacter(input);
    logWatcher.setCharacter(char.name);
    syncEngine.scheduleAfterEvent();
    broadcastSnapshot();
    return { ok: true };
  });

  ipcMain.handle("companion:select-character", (_event, characterId: string) => {
    const char = db.setActiveCharacter(characterId);
    if (char) {
      logWatcher.setCharacter(char.name);
      syncEngine.scheduleAfterEvent();
    }
    broadcastSnapshot();
    return { ok: Boolean(char) };
  });

  ipcMain.handle("companion:assign-item-slot", (_event, slot: CompanionSlot) => {
    if (!lastItem) {
      return { ok: false, error: "Nenhum item copiado ainda." };
    }
    const active = db.getActiveCharacter();
    if (!active) {
      return { ok: false, error: "Crie ou selecione um personagem ativo antes de salvar o slot." };
    }
    lastItem = {
      ...lastItem,
      assignedSlot: slot,
      gggItem: { ...lastItem.gggItem, inventoryId: slot }
    };
    db.saveGearSlot({ characterId: active.id, slot, item: lastItem });
    syncEngine.scheduleAfterEvent();
    broadcastSnapshot();
    return { ok: true };
  });

  ipcMain.handle("companion:update-settings", (_event, patch: Partial<CompanionSettings>) => {
    const next = db.updateSettings(patch);
    broadcastSnapshot();
    return next;
  });

  ipcMain.handle("companion:open-dashboard", async () => {
    const base = db.getSettings().apiBaseUrl.replace(/\/+$/, "");
    await shell.openExternal(`${base}/dashboard`);
  });
}

app.whenReady().then(() => {
  const dbPath = path.join(app.getPath("userData"), "luminarch-companion.sqlite");
  db = new CompanionDatabase(dbPath);
  const seed = areasSeed as { catalogVersion: string; areas: CachedArea[] };
  db.seedAreasIfEmpty(seed.catalogVersion, seed.areas);

  secrets = new DeviceSecretStore(db, safeStorage);
  syncEngine = new SyncEngine(db, secrets, app.getVersion(), broadcastSnapshot);
  logWatcher = new LogWatcher(handleLogEvent);

  const activeChar = db.getActiveCharacter();
  if (activeChar) logWatcher.setCharacter(activeChar.name);

  clipWatcher = new PassiveClipboardWatcher(
    { readText: () => clipboard.readText() },
    (rawText) => {
      const parsed = parseCompanionItem(rawText);
      if (parsed) {
        lastItem = parsed;
        broadcastSnapshot();
      }
    }
  );

  registerIpc();
  createWindow();
  startWatchingLog();
  void clipWatcher.start();
  syncEngine.start();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("before-quit", () => {
  logWatcher?.stop();
  clipWatcher?.stop();
  syncEngine?.stop();
  db?.close();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
