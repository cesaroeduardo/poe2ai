import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  safeStorage,
  shell,
  Tray
} from "electron";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import companionPackage from "../package.json";
import areasSeed from "../vendor/guia/areas-seed.json";
import { getShortcutBindings, validateShortcutBindings } from "../shared/shortcuts";
import { parseCompanionItem } from "../shared/item-adapter";
import { parseDotBuildText } from "../shared/dotbuild";
import { checkWaystoneText, type WaystoneCheckResult } from "../shared/poe2-tools";
import type {
  CompanionAuthInput,
  CompanionCopiedItem,
  CompanionEquippedGear,
  CompanionSettings,
  CompanionSlot,
  CompanionSnapshot,
  CreateOrUpdateCharacterInput
} from "../shared/types";
import { PassiveClipboardWatcher } from "./clipboard-watcher";
import { CompanionDatabase, type CachedArea } from "./db";
import { runGggPublicOAuth } from "./ggg-oauth";
import { DeviceSecretStore } from "./secret-store";
import { OverlayManager, resolvePreloadAndRendererPaths, type OverlayKind } from "./overlay-manager";
import { importPob2Source } from "./pob2-importer";
import { SessionTracker } from "./session-tracker";
import { SyncEngine } from "./sync-engine";
import { fetchEconomySnapshot, runPriceCheck } from "./trade-client";
import { CompanionUpdater } from "./updater";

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

// In development a standalone launcher can inherit Electron’s own package metadata.
const APP_VERSION = app.isPackaged ? app.getVersion() : companionPackage.version;

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let db: CompanionDatabase;
let secrets: DeviceSecretStore;
let syncEngine: SyncEngine;
let updater: CompanionUpdater;
let overlayManager: OverlayManager | null = null;
let sessionTracker: SessionTracker;
let sessionTickTimer: NodeJS.Timeout | null = null;
let logWatcher: InstanceType<typeof LogWatcher>;
let clipWatcher: PassiveClipboardWatcher;

function resolveAssetPath(filename: string): string | null {
  const candidates = [
    path.join(__dirname, "../../build", filename),
    path.join(app.getAppPath(), "build", filename)
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createTray() {
  if (tray) return;
  const iconPath = resolveAssetPath("tray-icon.png") ?? resolveAssetPath("icon.png");
  const image = iconPath ? nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 }) : nativeImage.createEmpty();
  tray = new Tray(image);
  tray.setToolTip(`Luminarch Companion v${APP_VERSION}`);

  const menu = Menu.buildFromTemplate([
    { label: "Abrir Luminarch Companion", click: () => showMainWindow() },
    { label: "Sincronizar agora", click: () => void syncEngine?.syncNow() },
    { label: "Verificar atualizações", click: () => void updater?.checkNow() },
    { type: "separator" },
    {
      label: "Sair",
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(menu);
  tray.on("click", () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      createWindow();
      return;
    }
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      showMainWindow();
    }
  });
  tray.on("double-click", () => showMainWindow());
}

let logStatus = {
  file: null as string | null,
  ok: false,
  error: null as string | null,
  hasObservedArea: false
};
let lastItem: CompanionCopiedItem | null = null;
let lastWaystoneCheck: WaystoneCheckResult | null = null;

function buildSnapshot(): CompanionSnapshot {
  const settings = db.getSettings();
  const syncState = syncEngine.getState();
  const deviceId = db.getMeta("device_id");
  const userId = db.getMeta("user_id");
  const userEmail = db.getMeta("user_email");
  const hasToken = Boolean(secrets.loadDeviceToken());

  const activeCharacter = db.getActiveCharacter();
  const equippedGear: Partial<Record<CompanionSlot, CompanionEquippedGear>> = {};
  if (activeCharacter) {
    for (const row of db.listGearForCharacter(activeCharacter.id)) {
      const parsed = parseCompanionItem(row.rawText);
      equippedGear[row.slot] = {
        id: row.id,
        characterId: row.characterId,
        slot: row.slot,
        rawText: row.rawText,
        gameLang: parsed?.gameLang ?? row.gameLang,
        name: parsed?.name || parsed?.base || row.slot,
        base: parsed?.base ?? "",
        itemClass: parsed?.itemClass ?? "",
        rarity: parsed?.rarity ?? "Normal",
        itemLevel: parsed?.itemLevel,
        corrupted: parsed?.corrupted ?? false,
        modDetails: parsed?.modDetails ?? [],
        updatedAt: row.updatedAt
      };
    }
  }

  return {
    appVersion: APP_VERSION,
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
    activeCharacter,
    characters: db.listCharacters(),
    equippedGear,
    lastArea: db.getLastArea(),
    lastItem,
    lastWaystoneCheck,
    importedBuild: activeCharacter ? db.getCharacterBuild(activeCharacter.id) : null,
    hasUnassignedBuild: db.hasUnassignedBuild(),
    sessionStats: sessionTracker.getSnapshot(),
    conflicts: syncState.conflicts,
    updateStatus: updater
      ? updater.getStatus()
      : {
          checking: false,
          available: false,
          latestVersion: null,
          assetName: null,
          downloadUrl: null,
          releaseUrl: null,
          checkedAt: null,
          downloading: false,
          downloadProgress: 0,
          downloadedBytes: 0,
          totalBytes: 0,
          downloadedFilePath: null,
          readyToInstall: false,
          installing: false,
          error: null
        },
    settings
  };
}

function broadcastSnapshot() {
  const snapshot = buildSnapshot();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("companion:snapshot", snapshot);
  }
  overlayManager?.broadcastSnapshot(snapshot);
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
    const cachedArea = db.getCachedArea(ev.areaId);
    const previouslyVisitedEndgame = sessionTracker.hasVisitedEndgame;
    sessionTracker.onAreaEntered({
      areaId: ev.areaId,
      nameEn: cachedArea?.nameEn ?? ev.areaId,
      namePt: cachedArea?.namePt ?? cachedArea?.nameEn ?? ev.areaId,
      act: cachedArea?.act ?? null,
      areaLevel,
      town: cachedArea?.town
    });
    if (!previouslyVisitedEndgame && sessionTracker.hasVisitedEndgame) db.markEndgameVisited();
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
    sessionTracker.onDeath();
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
  const iconPath =
    process.platform === "win32"
      ? resolveAssetPath("icon.ico") ?? resolveAssetPath("icon.png")
      : resolveAssetPath("icon.png");

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 820,
    minHeight: 640,
    title: "Luminarch Companion",
    backgroundColor: "#0c0c0c",
    autoHideMenuBar: true,
    titleBarStyle: "hidden",
    // Keep the Windows frame and edge resizing, but blend its outline into our dark chrome.
    ...(process.platform === "win32" ? { accentColor: "#202024" } : {}),
    titleBarOverlay: {
      color: "#0c0c0c",
      symbolColor: "#a1a1aa",
      height: 36
    },
    ...(iconPath ? { icon: iconPath } : {}),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.on("blur", () => overlayManager?.setShortcutCapture(false));
  mainWindow.on("close", (event) => {
    if (!isQuitting && db?.getSettings().minimizeToTray) {
      event.preventDefault();
      mainWindow?.hide();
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
          appVersion: APP_VERSION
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
          appVersion: APP_VERSION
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
      appVersion: APP_VERSION,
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

  ipcMain.handle("companion:paste-item-slot", async (_event, slot: CompanionSlot, rawText?: string) => {
    const active = db.getActiveCharacter();
    if (!active) {
      return { ok: false, error: "Crie ou selecione um personagem ativo antes de colar itens no inventário." };
    }
    const text = typeof rawText === "string" && rawText.trim() ? rawText : await clipboard.readText();
    const parsed = parseCompanionItem(text);
    if (!parsed) {
      return {
        ok: false,
        error: "Nenhum item válido do PoE2 encontrado na área de transferência. Copie um item com Ctrl+Alt+C no jogo."
      };
    }
    const assigned: CompanionCopiedItem = {
      ...parsed,
      assignedSlot: slot,
      gggItem: { ...parsed.gggItem, inventoryId: slot }
    };
    lastItem = assigned;
    db.saveGearSlot({ characterId: active.id, slot, item: assigned });
    syncEngine.scheduleAfterEvent();
    broadcastSnapshot();
    return { ok: true };
  });

  ipcMain.handle("companion:remove-item-slot", (_event, slot: CompanionSlot) => {
    const active = db.getActiveCharacter();
    if (!active) {
      return { ok: false, error: "Nenhum personagem ativo selecionado." };
    }
    db.deleteGearSlot({ characterId: active.id, slot });
    syncEngine.scheduleAfterEvent();
    broadcastSnapshot();
    return { ok: true };
  });

  ipcMain.handle("companion:update-settings", (event, patch: Partial<CompanionSettings>) => {
    if (Object.hasOwn(patch, "shortcutBindings")) {
      if (event.sender !== mainWindow?.webContents) throw new Error("Abra os atalhos nas Configurações do Companion.");
      const nextBindings = validateShortcutBindings(patch.shortcutBindings);
      overlayManager?.checkShortcutChanges(getShortcutBindings(db.getSettings()), nextBindings);
      patch = { ...patch, shortcutBindings: nextBindings };
    }
    const next = db.updateSettings(patch);
    overlayManager?.applySettings(next);
    broadcastSnapshot();
    return next;
  });

  ipcMain.handle("companion:shortcut-capture", (event, active: boolean) => {
    if (event.sender === mainWindow?.webContents) overlayManager?.setShortcutCapture(active === true && mainWindow.isFocused());
  });

  ipcMain.handle("companion:hide-overlay", (_event, kind: OverlayKind) => {
    overlayManager?.hide(kind);
  });

  ipcMain.handle("companion:toggle-regex-overlay", () => {
    overlayManager?.toggleRegexOverlay();
  });

  ipcMain.handle("companion:set-item-tip-pinned", (_event, pinned: boolean) => {
    overlayManager?.setItemTipPinned(Boolean(pinned));
  });

  ipcMain.handle("companion:open-pob-comparator", () => {
    overlayManager?.hide("item-tip");
    showMainWindow();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("companion:navigate", "pob2");
    }
  });

  ipcMain.handle("companion:open-craft-with-item", () => {
    overlayManager?.hide("item-tip");
    showMainWindow();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("companion:navigate", "craft-load");
    }
  });

  ipcMain.handle("companion:check-updates", async () => {
    await updater.checkNow();
  });

  ipcMain.handle("companion:download-update", async () => {
    return await updater.downloadUpdate();
  });

  ipcMain.handle("companion:cancel-update-download", () => {
    updater.cancelDownload();
  });

  ipcMain.handle("companion:install-update", async () => {
    return await updater.installUpdate({
      isPackaged: app.isPackaged,
      execPath: process.execPath,
      quitApp: () => {
        isQuitting = true;
        app.quit();
      },
      openPath: (filePath) => shell.openPath(filePath)
    });
  });

  ipcMain.handle("companion:open-update", async () => {
    const status = updater.getStatus();
    const url = status.releaseUrl || status.downloadUrl || "https://github.com/cesaroeduardo/poe2ai/releases";
    await shell.openExternal(url);
  });

  ipcMain.handle(
    "companion:price-check",
    async (
      _event,
      input?: {
        rawText?: string;
        name?: string;
        baseType?: string;
        rarity?: string;
        itemLevel?: number;
        corrupted?: boolean;
        league?: string;
      }
    ) => {
      try {
        let name = input?.name;
        let baseType = input?.baseType;
        let rarity = input?.rarity;
        let itemLevel = input?.itemLevel;
        let corrupted = input?.corrupted;

        if (!name && !baseType) {
          const text = input?.rawText || (await clipboard.readText());
          const parsed = parseCompanionItem(text);
          if (!parsed) {
            return {
              ok: false,
              error: "Copie um item no PoE2 (Ctrl+Alt+C) antes de fazer o price check."
            };
          }
          name = parsed.name || undefined;
          baseType = parsed.base || undefined;
          rarity = parsed.rarity;
          itemLevel = parsed.itemLevel;
          corrupted = parsed.corrupted;
        }

        return await runPriceCheck(APP_VERSION, {
          name,
          baseType,
          rarity,
          itemLevel,
          corrupted,
          league: input?.league
        });
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "Erro ao consultar o Trade oficial."
        };
      }
    }
  );

  ipcMain.handle("companion:get-economy", async (_event, league?: string, type?: string) => {
    try {
      const data = await fetchEconomySnapshot(APP_VERSION, league, type || "Currency");
      return { ok: true, data };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Erro ao carregar poe.ninja." };
    }
  });

  ipcMain.handle("companion:copy-text", (_event, text: string) => {
    clipboard.writeText(text);
  });

  ipcMain.handle("companion:open-url", async (_event, url: string) => {
    if (/^https?:\/\//i.test(url)) {
      await shell.openExternal(url);
    }
  });

  ipcMain.handle("companion:toggle-session-timer", () => {
    sessionTracker.toggleRunning();
    broadcastSnapshot();
  });

  ipcMain.handle("companion:reset-session", () => {
    sessionTracker.reset();
    broadcastSnapshot();
  });

  const buildCharacterError = (characterId: string) => typeof characterId !== "string" || db.getActiveCharacter()?.id !== characterId
    ? "O personagem ativo mudou. Abra a build novamente." : null;

  ipcMain.handle("companion:import-dotbuild", async (_event, characterId: string) => {
    const error = buildCharacterError(characterId);
    if (error) return { ok: false, error };
    const result = await dialog.showOpenDialog({
      title: "Importar arquivo .build do Path of Exile 2",
      filters: [
        { name: "Arquivos de build", extensions: ["build", "json", "txt", "xml"] },
        { name: "All Files", extensions: ["*"] }
      ],
      properties: ["openFile"]
    });
    if (result.canceled || !result.filePaths[0]) {
      return { ok: false, error: "Importação cancelada." };
    }
    try {
      const filePath = result.filePaths[0];
      const raw = fs.readFileSync(filePath, "utf8");
      const parsed = raw.trim().startsWith("<")
        ? await importPob2Source(raw)
        : parseDotBuildText(raw, path.basename(filePath, path.extname(filePath)));
      if (buildCharacterError(characterId) || !db.setCharacterBuild(characterId, parsed)) {
        return { ok: false, error: "O personagem ativo mudou. Abra a build novamente." };
      }
      broadcastSnapshot();
      return { ok: true, name: parsed.name };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Não foi possível ler o arquivo .build." };
    }
  });

  ipcMain.handle("companion:import-pob2", async (_event, rawInput: string, characterId: string) => {
    const error = buildCharacterError(characterId);
    if (error) return { ok: false, error };
    try {
      const parsed = await importPob2Source(rawInput);
      if (buildCharacterError(characterId) || !db.setCharacterBuild(characterId, parsed)) {
        return { ok: false, error: "O personagem ativo mudou. Abra a build novamente." };
      }
      broadcastSnapshot();
      return {
        ok: true,
        name: parsed.name,
        slotCount: Object.keys(parsed.targetSlots).length
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Não foi possível importar o código da build."
      };
    }
  });

  ipcMain.handle("companion:clear-dotbuild", (_event, characterId: string) => {
    const error = buildCharacterError(characterId);
    if (error) return { ok: false, error };
    const ok = db.setCharacterBuild(characterId, null);
    if (ok) broadcastSnapshot();
    return { ok };
  });

  ipcMain.handle("companion:assign-unassigned-build", (_event, characterId: string) => {
    const error = buildCharacterError(characterId);
    if (error) return { ok: false, error };
    const ok = db.assignUnassignedBuild(characterId);
    if (ok) broadcastSnapshot();
    return { ok, error: ok ? undefined : "Não foi possível vincular a build anterior." };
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
  syncEngine = new SyncEngine(db, secrets, APP_VERSION, broadcastSnapshot);
  updater = new CompanionUpdater(APP_VERSION, broadcastSnapshot);
  sessionTracker = new SessionTracker(db.hasVisitedEndgame());
  logWatcher = new LogWatcher(handleLogEvent);

  const activeChar = db.getActiveCharacter();
  if (activeChar) logWatcher.setCharacter(activeChar.name);

  clipWatcher = new PassiveClipboardWatcher(
    { readText: () => clipboard.readText() },
    (rawText) => {
      const ws = checkWaystoneText(rawText);
      if (ws.isWaystone) {
        lastWaystoneCheck = ws;
      }
      const parsed = parseCompanionItem(rawText);
      if (parsed) {
        lastItem = parsed;
      }
      if (ws.isWaystone || parsed) {
        broadcastSnapshot();
        overlayManager?.showItemTip();
      }
    }
  );

  const { preloadPath, rendererIndexPath } = resolvePreloadAndRendererPaths(__dirname);
  overlayManager = new OverlayManager(
    db.getSettings(),
    preloadPath,
    rendererIndexPath,
    (position) => {
      db.updateSettings(position);
      broadcastSnapshot();
    },
    (id) => {
      if (id === "restoreWindow") {
        showMainWindow();
        if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isMaximized()) mainWindow.maximize();
        return;
      }
      const cur = db.getSettings();
      const patch = id === "toggleOverlays" ? { overlayEnabled: !cur.overlayEnabled }
        : id === "toggleMapHud" ? { overlayMapTimer: !cur.overlayMapTimer }
        : { overlayLocked: !cur.overlayLocked };
      const next = db.updateSettings(patch);
      overlayManager?.applySettings(next);
      broadcastSnapshot();
    }
  );
  overlayManager.applySettings(db.getSettings());
  overlayManager.setAccountLinked(buildSnapshot().linkStatus.linked);

  registerIpc();
  createWindow();
  createTray();
  startWatchingLog();
  void clipWatcher.start();
  syncEngine.start();
  setTimeout(() => void updater.checkNow(), 5_000);
  setInterval(() => void updater.checkNow(), 2 * 60 * 60 * 1000);
  sessionTickTimer = setInterval(() => {
    const mainVis = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible());
    const hudVis = Boolean(overlayManager?.isHudVisible());
    if (mainVis || hudVis) {
      broadcastSnapshot();
    }
  }, 1_000);

  app.on("activate", () => {
    showMainWindow();
  });
});

app.on("before-quit", () => {
  isQuitting = true;
  if (sessionTickTimer) clearInterval(sessionTickTimer);
  logWatcher?.stop();
  clipWatcher?.stop();
  syncEngine?.stop();
  overlayManager?.destroy();
  overlayManager = null;
  tray?.destroy();
  tray = null;
  db?.close();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin" && !db?.getSettings().minimizeToTray) {
    app.quit();
  }
});
