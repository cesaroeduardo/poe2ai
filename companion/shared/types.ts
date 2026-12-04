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
  "Charm"
] as const;

export type CompanionSlot = (typeof COMPANION_SLOTS)[number];

export type CompanionSettings = {
  apiBaseUrl: string;
  gggPublicClientId: string;
  clientLogPath: string | null;
  gameLang: "auto" | "pt" | "en";
  sendAreaHistory: boolean;
  sendDeaths: boolean;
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
  lastArea: CompanionAreaInfo | null;
  lastItem: CompanionCopiedItem | null;
  conflicts: ConflictNotice[];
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
