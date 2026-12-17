import { contextBridge, ipcRenderer } from "electron";
import type {
  CompanionAuthInput,
  CompanionSettings,
  CompanionSlot,
  CompanionSnapshot,
  CreateOrUpdateCharacterInput,
  EconomySnapshot,
  ImportedDotBuild,
  PriceCheckRequest,
  PriceCheckResponse,
  SavedBuildSummary
} from "../shared/types";

export interface LuminarchBridge {
  getSnapshot(): Promise<CompanionSnapshot>;
  onSnapshot(listener: (snapshot: CompanionSnapshot) => void): () => void;
  onNavigate(listener: (tab: string) => void): () => void;
  openPobComparator(): Promise<void>;
  openBuildOverview(): Promise<void>;
  openCraftWithItem(): Promise<void>;
  detectClientLog(): Promise<{ found: string | null; candidates: string[] }>;
  pickClientLog(): Promise<{ selected: string | null }>;
  authWithPassword(
    input: CompanionAuthInput
  ): Promise<{ ok: boolean; needsEmailConfirmation?: boolean; message?: string; error?: string }>;
  linkWithCode(code: string): Promise<{ ok: boolean; error?: string }>;
  startGggOAuth(): Promise<{ ok: boolean; linked?: boolean; message?: string; error?: string }>;
  unlinkDevice(): Promise<{ ok: boolean }>;
  syncNow(): Promise<{ ok: boolean; error?: string }>;
  saveCharacter(input: CreateOrUpdateCharacterInput): Promise<{ ok: boolean; error?: string }>;
  deleteCharacter(characterId: string): Promise<{ ok: boolean; error?: string }>;
  selectActiveCharacter(characterId: string): Promise<{ ok: boolean }>;
  assignLastItemSlot(slot: CompanionSlot): Promise<{ ok: boolean; error?: string }>;
  pasteItemToSlot(slot: CompanionSlot, rawText?: string): Promise<{ ok: boolean; error?: string }>;
  removeItemFromSlot(slot: CompanionSlot): Promise<{ ok: boolean; error?: string }>;
  updateSettings(patch: Partial<CompanionSettings>): Promise<CompanionSettings>;
  setShortcutCapture(active: boolean): Promise<void>;
  hideOverlay(kind: "hud" | "regex" | "item-tip" | "build"): Promise<void>;
  toggleRegexOverlay(): Promise<void>;
  toggleBuildOverlay(): Promise<void>;
  setItemTipPinned(pinned: boolean): Promise<void>;
  checkForUpdates(): Promise<void>;
  downloadUpdate(): Promise<{ ok: boolean; filePath?: string; error?: string }>;
  cancelUpdateDownload(): Promise<void>;
  installUpdate(): Promise<{ ok: boolean; error?: string }>;
  openUpdateDownload(): Promise<void>;
  priceCheck(input?: PriceCheckRequest): Promise<PriceCheckResponse>;
  getLeagueCastles(force?: boolean): Promise<import("../shared/castles").CastleResponse>;
  getEconomy(league?: string, type?: string): Promise<{ ok: boolean; data?: EconomySnapshot; error?: string }>;
  copyText(text: string): Promise<void>;
  openExternalUrl(url: string): Promise<void>;
  toggleSessionTimer(): Promise<void>;
  resetSession(): Promise<void>;
  importDotBuild(characterId: string): Promise<{ ok: boolean; name?: string; error?: string }>;
  importPob2(rawInput: string, characterId: string): Promise<{ ok: boolean; name?: string; slotCount?: number; error?: string }>;
  clearImportedBuild(characterId: string): Promise<{ ok: boolean; error?: string }>;
  assignUnassignedBuild(characterId: string): Promise<{ ok: boolean; error?: string }>;
  saveBuild(
    characterId: string,
    build: ImportedDotBuild,
    saveToLibrary?: boolean
  ): Promise<{ ok: boolean; build?: ImportedDotBuild; error?: string }>;
  listSavedBuilds(): Promise<{ ok: boolean; builds: SavedBuildSummary[]; error?: string }>;
  loadSavedBuild(buildId: string, characterId: string): Promise<{ ok: boolean; name?: string; error?: string }>;
  duplicateSavedBuild(buildId: string): Promise<{ ok: boolean; build?: SavedBuildSummary; error?: string }>;
  deleteSavedBuild(buildId: string): Promise<{ ok: boolean; error?: string }>;
  exportBuild(
    build: ImportedDotBuild,
    format: "json" | "pob-code" | "file-json" | "file-xml"
  ): Promise<{ ok: boolean; content?: string; filePath?: string; error?: string }>;
  openDashboard(): Promise<void>;
}

const api: LuminarchBridge = {
  getSnapshot: () => ipcRenderer.invoke("companion:get-snapshot"),
  onSnapshot: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, snapshot: CompanionSnapshot) => listener(snapshot);
    ipcRenderer.on("companion:snapshot", handler);
    return () => ipcRenderer.removeListener("companion:snapshot", handler);
  },
  onNavigate: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, tab: string) => listener(tab);
    ipcRenderer.on("companion:navigate", handler);
    return () => ipcRenderer.removeListener("companion:navigate", handler);
  },
  openPobComparator: () => ipcRenderer.invoke("companion:open-pob-comparator"),
  openBuildOverview: () => ipcRenderer.invoke("companion:open-build-overview"),
  openCraftWithItem: () => ipcRenderer.invoke("companion:open-craft-with-item"),
  detectClientLog: () => ipcRenderer.invoke("companion:detect-log"),
  pickClientLog: () => ipcRenderer.invoke("companion:pick-log"),
  authWithPassword: (input) => ipcRenderer.invoke("companion:auth-password", input),
  linkWithCode: (code) => ipcRenderer.invoke("companion:link-code", code),
  startGggOAuth: () => ipcRenderer.invoke("companion:ggg-oauth"),
  unlinkDevice: () => ipcRenderer.invoke("companion:unlink"),
  syncNow: () => ipcRenderer.invoke("companion:sync-now"),
  saveCharacter: (input) => ipcRenderer.invoke("companion:save-character", input),
  deleteCharacter: (characterId) => ipcRenderer.invoke("companion:delete-character", characterId),
  selectActiveCharacter: (characterId) => ipcRenderer.invoke("companion:select-character", characterId),
  assignLastItemSlot: (slot) => ipcRenderer.invoke("companion:assign-item-slot", slot),
  pasteItemToSlot: (slot, rawText) => ipcRenderer.invoke("companion:paste-item-slot", slot, rawText),
  removeItemFromSlot: (slot) => ipcRenderer.invoke("companion:remove-item-slot", slot),
  updateSettings: (patch) => ipcRenderer.invoke("companion:update-settings", patch),
  setShortcutCapture: (active) => ipcRenderer.invoke("companion:shortcut-capture", active),
  hideOverlay: (kind) => ipcRenderer.invoke("companion:hide-overlay", kind),
  toggleRegexOverlay: () => ipcRenderer.invoke("companion:toggle-regex-overlay"),
  toggleBuildOverlay: () => ipcRenderer.invoke("companion:toggle-build-overlay"),
  setItemTipPinned: (pinned) => ipcRenderer.invoke("companion:set-item-tip-pinned", pinned),
  checkForUpdates: () => ipcRenderer.invoke("companion:check-updates"),
  downloadUpdate: () => ipcRenderer.invoke("companion:download-update"),
  cancelUpdateDownload: () => ipcRenderer.invoke("companion:cancel-update-download"),
  installUpdate: () => ipcRenderer.invoke("companion:install-update"),
  openUpdateDownload: () => ipcRenderer.invoke("companion:open-update"),
  priceCheck: (input) => ipcRenderer.invoke("companion:price-check", input),
  getLeagueCastles: (force) => ipcRenderer.invoke("companion:get-league-castles", force),
  getEconomy: (league, type) => ipcRenderer.invoke("companion:get-economy", league, type),
  copyText: (text) => ipcRenderer.invoke("companion:copy-text", text),
  openExternalUrl: (url) => ipcRenderer.invoke("companion:open-url", url),
  toggleSessionTimer: () => ipcRenderer.invoke("companion:toggle-session-timer"),
  resetSession: () => ipcRenderer.invoke("companion:reset-session"),
  importDotBuild: (characterId) => ipcRenderer.invoke("companion:import-dotbuild", characterId),
  importPob2: (rawInput, characterId) => ipcRenderer.invoke("companion:import-pob2", rawInput, characterId),
  clearImportedBuild: (characterId) => ipcRenderer.invoke("companion:clear-dotbuild", characterId),
  assignUnassignedBuild: (characterId) => ipcRenderer.invoke("companion:assign-unassigned-build", characterId),
  saveBuild: (characterId, build, saveToLibrary = true) =>
    ipcRenderer.invoke("companion:save-build", characterId, build, saveToLibrary),
  listSavedBuilds: () => ipcRenderer.invoke("companion:list-saved-builds"),
  loadSavedBuild: (buildId, characterId) => ipcRenderer.invoke("companion:load-saved-build", buildId, characterId),
  duplicateSavedBuild: (buildId) => ipcRenderer.invoke("companion:duplicate-saved-build", buildId),
  deleteSavedBuild: (buildId) => ipcRenderer.invoke("companion:delete-saved-build", buildId),
  exportBuild: (build, format) => ipcRenderer.invoke("companion:export-build", build, format),
  openDashboard: () => ipcRenderer.invoke("companion:open-dashboard")
};

contextBridge.exposeInMainWorld("luminarch", api);
