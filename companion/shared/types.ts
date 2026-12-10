import type { ShortcutBindings } from "./shortcuts";
import type { WaystoneCheckResult } from "./poe2-tools";
import type {
  BuildWarning,
  BuildWeaponSetNodes,
  ImportedDotBuild,
  PobPassiveSpec,
  PobSkillSet,
  PobTargetModKind,
  SavedBuildSummary,
  TargetSlotSpec
} from "./dotbuild";
import type {
  PriceCheckFilters,
  PriceCheckModFilter,
  PriceCheckPreset,
  PriceCheckRequest
} from "./price-check";
import type { SessionStatsSnapshot } from "../main/session-tracker";

export type {
  BuildWarning,
  BuildWeaponSetNodes,
  ImportedDotBuild,
  PobPassiveSpec,
  PobSkillSet,
  PobTargetModKind,
  PriceCheckFilters,
  PriceCheckModFilter,
  PriceCheckPreset,
  PriceCheckRequest,
  SavedBuildSummary,
  SessionStatsSnapshot,
  TargetSlotSpec
};

export const COMPANION_SLOTS = [
  "Weapon",
  "Offhand",
  "Weapon2",
  "Offhand2",
  "Helm",
  "BodyArmour",
  "Gloves",
  "Boots",
  "Amulet",
  "Ring",
  "Ring2",
  "Belt",
  "Flask",
  "Flask2",
  "Charm",
  "Charm2",
  "Charm3"
] as const;

export type CompanionSlot = (typeof COMPANION_SLOTS)[number];

export type OverlayPanelKind = "regex" | "item-tip" | "build";
export type OverlayPanelPositions = Partial<Record<OverlayPanelKind, { x: number; y: number }>>;

export type OverlayHudAnchor =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right"
  | "custom";

export type HomeChartsMode = "auto" | "campaign" | "endgame";

export type CompanionSettings = {
  apiBaseUrl: string;
  gggPublicClientId: string;
  clientLogPath: string | null;
  gameLang: "auto" | "pt" | "en";
  homeChartsMode: HomeChartsMode;
  sendAreaHistory: boolean;
  sendDeaths: boolean;
  minimizeToTray: boolean;
  soundEnabled: boolean;
  overlayEnabled: boolean;
  overlayMapTimer: boolean;
  overlayRegexShortcut: boolean;
  overlayItemTip: boolean;
  overlayCapsLockShortcut: boolean;
  shortcutBindings?: ShortcutBindings;
  overlayOpacity: number;
  overlayScale: number;
  overlayLocked: boolean;
  overlayHudAnchor: OverlayHudAnchor;
  overlayHudPos: { x: number; y: number } | null;
  overlayPanelPositions?: OverlayPanelPositions;
};

export type CompanionCharacter = {
  id: string;
  name: string;
  class: string | null;
  ascendancy: string | null;
  level: number | null;
  mainSkill: string | null;
  supportGems: string[];
  league: string | null;
  isActive: boolean;
  revision: number;
  updatedAt: string;
  deletedAt: string | null;
};

export type CompanionAreaInfo = {
  areaId: string;
  nameEn: string;
  namePt: string;
  act: number | null;
  areaLevel: number | null;
  observedAt: string;
};

export type CompanionModDetail = {
  kind: string;
  origin?: string | null;
  name?: string;
  tier?: number;
  tags?: string;
  text: string;
  roll?: number;
  displayLines?: Array<Array<{ text: string; range?: { min: number; max: number } }>>;
};

export type CompanionCopiedItem = {
  rawText: string;
  gameLang: "en" | "pt";
  advanced: boolean;
  name: string;
  base: string;
  itemClass: string;
  rarity: string;
  itemLevel?: number;
  corrupted: boolean;
  parsed: Record<string, unknown>;
  gggItem: Record<string, unknown>;
  modDetails: CompanionModDetail[];
  untranslatedLines: string[];
  assignedSlot: CompanionSlot | null;
  capturedAt: string;
};

export type CompanionEquippedGear = {
  id: string;
  characterId: string;
  slot: CompanionSlot;
  rawText: string;
  gameLang: "en" | "pt";
  name: string;
  base: string;
  itemClass: string;
  rarity: string;
  itemLevel?: number;
  corrupted: boolean;
  modDetails: CompanionModDetail[];
  updatedAt: string;
};

export type EconomyCurrency = { id: string; name: string; iconUrl: string | null };

export type EconomyLine = {
  id: string;
  name: string;
  divineValue: number;
  exaltedValue: number | null;
  change7d: number | null;
  iconUrl: string | null;
  sparkline: Array<number | null>;
  volumePerHour: number | null;
  popularPair: { currency: EconomyCurrency; currencyPerItem: number } | null;
};

export type EconomySnapshot = {
  primaryCurrency: EconomyCurrency;
  league: string;
  type: string;
  exaltedPerDivine: number | null;
  lines: EconomyLine[];
  fetchedAt: string;
};

export type PriceCheckResponse = {
  ok: boolean;
  error?: string;
  league?: string;
  queryLabel?: string;
  totalListings?: number;
  tradeUrl?: string | null;
  minPrice?: { amount: number; currency: string } | null;
  medianPrice?: { amount: number; currency: string } | null;
  listings?: Array<{
    priceAmount: number;
    priceCurrency: string;
    accountName: string | null;
    itemName: string;
    itemLevel: number | null;
    indexedAt?: string | null;
    corrupted?: boolean;
  }>;
  exaltedPerDivine?: number | null;
  note?: string;
  cached?: boolean;
  unresolvedMods?: string[];
  rateLimit?: {
    remaining: number | null;
    limit: number | null;
    waitSeconds: number;
  };
};

export type ConflictNotice = {
  id: string;
  entity: "character" | "gear";
  message: string;
  losingSnapshot: Record<string, unknown>;
  at: string;
};

export type CompanionSnapshot = {
  appVersion: string;
  logStatus: {
    file: string | null;
    ok: boolean;
    error: string | null;
    hasObservedArea: boolean;
  };
  linkStatus: {
    linked: boolean;
    deviceId: string | null;
    userId: string | null;
    email: string | null;
    revoked: boolean;
  };
  gggStatus: {
    authenticated: boolean;
    accountName: string | null;
    accountId: string | null;
  };
  syncStatus: {
    pendingOps: number;
    syncing: boolean;
    lastSyncAt: string | null;
    lastError: string | null;
    nextRetryAt: string | null;
    catalogVersion: string | null;
  };
  activeCharacter: CompanionCharacter | null;
  characters: CompanionCharacter[];
  equippedGear: Partial<Record<CompanionSlot, CompanionEquippedGear>>;
  lastArea: CompanionAreaInfo | null;
  lastItem: CompanionCopiedItem | null;
  lastWaystoneCheck: WaystoneCheckResult | null;
  importedBuild: ImportedDotBuild | null;
  hasUnassignedBuild: boolean;
  sessionStats: SessionStatsSnapshot;
  conflicts: ConflictNotice[];
  updateStatus: {
    checking: boolean;
    available: boolean;
    latestVersion: string | null;
    assetName: string | null;
    downloadUrl: string | null;
    releaseUrl: string | null;
    checkedAt: string | null;
    downloading: boolean;
    downloadProgress: number;
    downloadedBytes: number;
    totalBytes: number;
    downloadedFilePath: string | null;
    readyToInstall: boolean;
    installing: boolean;
    error: string | null;
  };
  settings: CompanionSettings;
};

export type CreateOrUpdateCharacterInput = {
  id?: string;
  name: string;
  class?: string | null;
  ascendancy?: string | null;
  level?: number | null;
  mainSkill?: string | null;
  league?: string | null;
  isActive?: boolean;
};

export type CompanionAuthInput = {
  mode: "signin" | "signup";
  email: string;
  password: string;
};
