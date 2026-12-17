import React from "react";
import ReactDOM from "react-dom/client";
import type { CompanionSettings, CompanionSnapshot } from "../shared/types";
import { App } from "./App";
import { OverlayRoot, type OverlayMode } from "./OverlayRoot";
import "./styles.css";
import "./inventory-board.css";

function installBrowserPreviewShim() {
  if (typeof window === "undefined" || window.luminarch) return;
  const listeners = new Set<(s: CompanionSnapshot) => void>();
  let settings: CompanionSettings = {
    apiBaseUrl: "https://luminarchai.vercel.app",
    gggPublicClientId: "",
    clientLogPath: "C:\\Program Files (x86)\\Grinding Gear Games\\Path of Exile 2\\logs\\Client.txt",
    gameLang: "pt",
    homeChartsMode: "auto",
    sendAreaHistory: true,
    sendDeaths: true,
    minimizeToTray: true,
    soundEnabled: true,
    overlayEnabled: true,
    overlayMapTimer: true,
    overlayRegexShortcut: true,
    overlayItemTip: true,
    overlayCapsLockShortcut: false,
    overlayOpacity: 0.92,
    overlayScale: 1,
    overlayLocked: true,
    overlayHudAnchor: "top-center",
    overlayHudPos: null
  };

  let snapshot: CompanionSnapshot = {
    appVersion: "0.1.15-preview",
    logStatus: {
      file: settings.clientLogPath,
      ok: true,
      error: null,
      hasObservedArea: true
    },
    linkStatus: {
      linked: true,
      deviceId: "preview-device",
      userId: "preview-user",
      email: "exile@luminarch.app",
      revoked: false
    },
    gggStatus: { authenticated: false, accountName: null, accountId: null },
    syncStatus: {
      pendingOps: 0,
      syncing: false,
      lastSyncAt: new Date().toISOString(),
      lastError: null,
      nextRetryAt: null,
      catalogVersion: "35a78c9"
    },
    activeCharacter: {
      id: "char-1",
      name: "LuminarchExile",
      class: "Monk",
      ascendancy: "Invoker",
      level: 88,
      mainSkill: "Ice Strike",
      supportGems: [],
      league: "Standard",
      isActive: true,
      revision: 1,
      updatedAt: new Date().toISOString(),
      deletedAt: null
    },
    characters: [
      {
        id: "char-1",
        name: "LuminarchExile",
        class: "Monk",
        ascendancy: "Invoker",
        level: 88,
        mainSkill: "Ice Strike",
        supportGems: [],
        league: "Standard",
        isActive: true,
        revision: 1,
        updatedAt: new Date().toISOString(),
        deletedAt: null
      }
    ],
    equippedGear: {},
    lastArea: {
      areaId: "g1_2",
      nameEn: "Clearfell",
      namePt: "Clearfell",
      act: 1,
      areaLevel: 2,
      observedAt: new Date().toISOString()
    },
    lastItem: null,
    lastWaystoneCheck: null,
    importedBuild: null,
    hasUnassignedBuild: false,
    sessionStats: {
      running: true,
      startedAt: new Date().toISOString(),
      totalElapsedSec: 1240,
      currentAreaName: "Clearfell",
      currentAct: 1,
      currentZoneSec: 142,
      inMap: false,
      hasVisitedEndgame: false,
      actSplits: [{ act: 1, durationSec: 1240, deaths: 0 }],
      totalDeaths: 0,
      mapsCompleted: 0,
      avgMapSec: null,
      mapsPerHour: null,
      timeInMapsSec: 0,
      timeInHideoutSec: 0,
      timeInEndgameHubSec: 0,
      recentMaps: []
    },
    conflicts: [],
    updateStatus: {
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

  const emit = () => {
    snapshot = { ...snapshot, settings: { ...settings } };
    listeners.forEach((fn) => fn(snapshot));
  };

  window.luminarch = {
    getSnapshot: async () => snapshot,
    onSnapshot: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onNavigate: () => () => {},
    openPobComparator: async () => {},
    openBuildOverview: async () => {},
    openCraftWithItem: async () => {},
    detectClientLog: async () => ({ found: settings.clientLogPath, candidates: [] }),
    pickClientLog: async () => ({ selected: null }),
    authWithPassword: async () => ({ ok: true }),
    linkWithCode: async () => ({ ok: true }),
    startGggOAuth: async () => ({ ok: false, error: "Preview mode" }),
    unlinkDevice: async () => ({ ok: true }),
    syncNow: async () => ({ ok: true }),
    saveCharacter: async () => ({ ok: true }),
    deleteCharacter: async (id) => {
      const existing = snapshot.characters.find((character) => character.id === id);
      if (!existing) return { ok: false, error: "Personagem não encontrado." };
      const remaining = snapshot.characters.filter((character) => character.id !== id);
      const wasActive = snapshot.activeCharacter?.id === id;
      const nextId = wasActive ? remaining[0]?.id : snapshot.activeCharacter?.id;
      const characters = remaining.map((character) => ({ ...character, isActive: character.id === nextId }));
      snapshot = {
        ...snapshot, characters,
        activeCharacter: characters.find((character) => character.isActive) ?? null,
        ...(wasActive ? { equippedGear: {}, importedBuild: null, hasUnassignedBuild: false } : {})
      };
      emit();
      return { ok: true };
    },
    selectActiveCharacter: async () => ({ ok: true }),
    assignLastItemSlot: async () => ({ ok: true }),
    pasteItemToSlot: async () => ({ ok: false, error: "Modo preview no navegador" }),
    removeItemFromSlot: async () => ({ ok: true }),
    setShortcutCapture: async () => {},
    updateSettings: async (patch) => {
      settings = { ...settings, ...patch };
      emit();
      return settings;
    },
    hideOverlay: async () => {},
    toggleRegexOverlay: async () => {},
    toggleBuildOverlay: async () => {},
    setItemTipPinned: async () => {},
    checkForUpdates: async () => {},
    downloadUpdate: async () => ({ ok: false, error: "Modo preview no navegador" }),
    cancelUpdateDownload: async () => {},
    installUpdate: async () => ({ ok: false, error: "Modo preview no navegador" }),
    openUpdateDownload: async () => {},
    priceCheck: async () => ({ ok: false, error: "Disponível no app Electron" }),
    getLeagueCastles: async () => ({ ok: false, error: "Mapa público disponível no aplicativo Electron." }),
    getEconomy: async () => ({ ok: false, error: "Disponível no app Electron" }),
    copyText: async (text) => {
      await navigator.clipboard?.writeText(text).catch(() => {});
    },
    openExternalUrl: async (url) => {
      window.open(url, "_blank", "noopener,noreferrer");
    },
    toggleSessionTimer: async () => {},
    resetSession: async () => {},
    importDotBuild: async () => ({ ok: false, error: "Disponível no app Electron" }),
    importPob2: async () => ({ ok: false, error: "Disponível no app Electron" }),
    clearImportedBuild: async () => {
      snapshot = { ...snapshot, importedBuild: null };
      emit();
      return { ok: true };
    },
    assignUnassignedBuild: async () => ({ ok: false, error: "Disponível no app Electron" }),
    saveBuild: async (_characterId, nextBuild) => {
      snapshot = { ...snapshot, importedBuild: nextBuild };
      emit();
      return { ok: true, build: nextBuild };
    },
    listSavedBuilds: async () => ({ ok: true, builds: [] }),
    loadSavedBuild: async () => ({ ok: false, error: "Disponível no app Electron" }),
    duplicateSavedBuild: async () => ({ ok: false, error: "Disponível no app Electron" }),
    deleteSavedBuild: async () => ({ ok: false, error: "Disponível no app Electron" }),
    exportBuild: async () => ({ ok: false, error: "Disponível no app Electron" }),
    openDashboard: async () => {
      window.open(settings.apiBaseUrl, "_blank", "noopener,noreferrer");
    }
  };
}

installBrowserPreviewShim();

function parseOverlayMode(): OverlayMode | null {
  const match = window.location.hash.match(/overlay=(hud|regex|item-tip|build)/);
  return match ? (match[1] as OverlayMode) : null;
}

const overlayMode = parseOverlayMode();
if (overlayMode) {
  document.documentElement.classList.add("is-overlay");
  document.body.classList.add("is-overlay");
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {overlayMode ? <OverlayRoot mode={overlayMode} /> : <App />}
  </React.StrictMode>
);
