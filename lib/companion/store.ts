import { randomUUID } from "node:crypto";
import { parseCopiedItemText } from "@/lib/catalog/item-parser";
import { findAreaInCatalog, getCatalog, getCatalogAreaDetail } from "@/lib/catalog/store";
import type { CompanionSlot, GggItem, ItemModDetail } from "@/lib/catalog/types";
import type { CompanionSyncInput, ManualCharacterInput, SyncOpInput } from "@/lib/companion/schemas";
import { generateDeviceToken, generateLinkCode, normalizeLinkCode, sha256Hex } from "@/lib/companion/tokens";
import { isMockMode, MOCK_USER } from "@/lib/ggg/mock";
import { createServiceClient } from "@/lib/supabase/server";

const LINK_CODE_TTL_MS = 10 * 60_000;
const STALE_AREA_SECONDS = 30 * 60;

export type CompanionDeviceSummary = {
  id: string;
  name: string | null;
  appVersion: string | null;
  createdAt: string;
  lastSeenAt: string | null;
  revokedAt: string | null;
};

export type AuthenticatedDevice = {
  deviceId: string;
  userId: string;
  name: string | null;
};

export type SyncOpResult = {
  opId: string;
  result: "applied" | "duplicate" | "conflict" | "rejected";
  error?: string;
  server?: {
    revision: number;
    payload: Record<string, unknown>;
  };
};

export type CompanionSyncResponse = {
  results: SyncOpResult[];
  changes: {
    characters: Record<string, unknown>[];
    gear: Record<string, unknown>[];
    bonusProgress: Array<{ bonusId: string; done: boolean; updatedAt: string }>;
  };
  nextCursor: string;
  catalogVersion: string;
};

export type CompanionContextResponse = {
  area: {
    id: string;
    nameEn: string;
    namePt: string;
    act: number | null;
    areaLevel: number | null;
    observedAt: string;
    ageSeconds: number;
  } | null;
  guideSteps: Array<{
    stepId: string;
    kind: string | null;
    titlePt: string | null;
    titleEn: string | null;
    notes: string[];
    notesEn: string[];
    rewards: Array<{ quest?: string; items?: string; from?: string }>;
  }>;
  bonuses: Array<{
    bonusId: string;
    title: string;
    titleEn?: string | null;
    how: string | null;
    howEn?: string | null;
    done: boolean;
  }>;
  nextSteps: Array<{
    stepId: string;
    areaId: string;
    titlePt: string | null;
    titleEn: string | null;
  }>;
  activeCharacter: {
    id: string;
    name: string;
    class: string | null;
    ascendancy: string | null;
    level: number | null;
    mainSkill: string | null;
    league: string | null;
  } | null;
  source: "companion";
  stale: boolean;
  catalogVersion: string;
  note?: string;
};

export type CompanionCharacterSummary = {
  id: string;
  name: string;
  class: string | null;
  ascendancy: string | null;
  level: number | null;
  mainSkill: string | null;
  supportGems: string[];
  league: string | null;
  isActive: boolean;
  gggCharacterId: string | null;
  revision: number;
  updatedAt: string;
};

export type CompanionCharacterGearResponse = {
  character: {
    id: string;
    name: string;
    realm: "poe2";
    class: string | null;
    ascendancy: string | null;
    league: string | null;
    level: number | null;
    mainSkill: string | null;
    supportGems: string[];
    equipment: GggItem[];
    jewels: unknown[];
    skills: unknown[];
    passives: null;
    metadata: { version: "poe2"; source: "companion-manual" };
  };
  modDetails: Record<string, ItemModDetail[]>;
  updatedAt: string;
};

export interface CompanionStore {
  createLinkCode(userId: string): Promise<{ code: string; expiresAt: string }>;
  consumeLinkCodeAndCreateDevice(input: {
    code: string;
    deviceName?: string;
    appVersion?: string;
  }): Promise<{ deviceId: string; deviceToken: string; userId: string } | null>;
  createDeviceForUser(input: {
    userId: string;
    deviceName?: string;
    appVersion?: string;
  }): Promise<{ deviceId: string; deviceToken: string; userId: string }>;
  findUserIdByGggAccountId(gggAccountId: string): Promise<string | null>;
  authenticateDevice(deviceToken: string): Promise<AuthenticatedDevice | null>;
  listDevices(userId: string): Promise<CompanionDeviceSummary[]>;
  revokeDevice(userId: string, deviceId: string): Promise<boolean>;
  applySyncBatch(input: {
    device: AuthenticatedDevice;
    body: CompanionSyncInput;
  }): Promise<CompanionSyncResponse>;
  getCompanionContext(userId: string): Promise<CompanionContextResponse>;
  listCharacters(userId: string): Promise<CompanionCharacterSummary[]>;
  upsertManualCharacter(userId: string, input: ManualCharacterInput): Promise<CompanionCharacterSummary>;
  deleteManualCharacter(userId: string, characterId: string): Promise<boolean>;
  getCharacterGear(userId: string, characterId: string): Promise<CompanionCharacterGearResponse | null>;
  upsertManualGearSlot(
    userId: string,
    characterId: string,
    slot: CompanionSlot,
    rawText: string
  ): Promise<{ ok: true; gearId: string; gggItem: GggItem } | { ok: false; error: string }>;
  deleteManualGearSlot(userId: string, characterId: string, slot: CompanionSlot): Promise<boolean>;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asIsoDate(value: unknown, fallback: string): string {
  if (typeof value === "string" && !Number.isNaN(Date.parse(value))) {
    return new Date(value).toISOString();
  }
  return fallback;
}

function isUuid(value: string | null): value is string {
  return Boolean(
    value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

async function buildContextResponse(params: {
  state: {
    areaId: string | null;
    areaLevel: number | null;
    activeCharacterId: string | null;
    observedAt: string;
  } | null;
  activeCharacter: CompanionContextResponse["activeCharacter"];
  bonusDoneById: Map<string, boolean>;
}): Promise<CompanionContextResponse> {
  const catalog = await getCatalog();
  const catalogVersion = catalog.sourceCommit;

  if (!params.state?.areaId) {
    return {
      area: null,
      guideSteps: [],
      bonuses: [],
      nextSteps: [],
      activeCharacter: params.activeCharacter,
      source: "companion",
      stale: false,
      catalogVersion,
      note: "No area has been reported by Luminarch Companion yet. Ask the player which area they are in or call get_catalog_area with the area name."
    };
  }

  const observedMs = Date.parse(params.state.observedAt);
  const ageSeconds = Number.isFinite(observedMs)
    ? Math.max(0, Math.floor((Date.now() - observedMs) / 1000))
    : 0;
  const stale = ageSeconds > STALE_AREA_SECONDS;
  const detail = await getCatalogAreaDetail(params.state.areaId);
  const fallbackArea = findAreaInCatalog(catalog, params.state.areaId);

  const areaBlock = detail
    ? {
        id: detail.area.id,
        nameEn: detail.area.nameEn,
        namePt: detail.area.namePt,
        act: detail.area.act,
        areaLevel: params.state.areaLevel,
        observedAt: params.state.observedAt,
        ageSeconds
      }
    : {
        id: fallbackArea?.areaId ?? params.state.areaId,
        nameEn: fallbackArea?.nameEn ?? params.state.areaId,
        namePt: fallbackArea?.namePt ?? fallbackArea?.nameEn ?? params.state.areaId,
        act: fallbackArea?.act ?? null,
        areaLevel: params.state.areaLevel,
        observedAt: params.state.observedAt,
        ageSeconds
      };

  const response: CompanionContextResponse = {
    area: areaBlock,
    guideSteps: (detail?.guideSteps ?? []).map((step) => ({
      stepId: step.stepId,
      kind: step.kind,
      titlePt: step.titlePt,
      titleEn: step.titleEn,
      notes: step.notes,
      notesEn: step.notesEn,
      rewards: step.rewards
    })),
    bonuses: (detail?.bonuses ?? []).map((bonus) => ({
      bonusId: bonus.bonusId,
      title: bonus.title,
      ...(bonus.titleEn ? { titleEn: bonus.titleEn } : {}),
      how: bonus.how,
      ...(bonus.howEn ? { howEn: bonus.howEn } : {}),
      done: Boolean(params.bonusDoneById.get(bonus.bonusId))
    })),
    nextSteps: detail?.nextSteps ?? [],
    activeCharacter: params.activeCharacter,
    source: "companion",
    stale,
    catalogVersion
  };

  if (stale) {
    response.note =
      "The last observed area from Luminarch Companion is older than 30 minutes. Confirm with the player if they are still there or ask their current area and call get_catalog_area.";
  }

  return response;
}

type MemoryDevice = {
  id: string;
  userId: string;
  name: string | null;
  tokenHash: string;
  appVersion: string | null;
  createdAt: string;
  lastSeenAt: string | null;
  revokedAt: string | null;
};

type MemoryLinkCode = {
  id: string;
  userId: string;
  codeHash: string;
  expiresAt: string;
  consumedAt: string | null;
};

type MemoryCharacter = {
  id: string;
  userId: string;
  name: string;
  class: string | null;
  ascendancy: string | null;
  level: number | null;
  mainSkill: string | null;
  supportGems: unknown[];
  league: string | null;
  isActive: boolean;
  gggCharacterId: string | null;
  revision: number;
  updatedAt: string;
  deletedAt: string | null;
};

type MemoryGear = {
  id: string;
  userId: string;
  characterId: string;
  slot: string;
  rawText: string;
  gameLang: string | null;
  parsed: Record<string, unknown>;
  gggItem: Record<string, unknown> | null;
  revision: number;
  updatedAt: string;
  deletedAt: string | null;
};

type MemoryState = {
  userId: string;
  areaId: string | null;
  areaLevel: number | null;
  activeCharacterId: string | null;
  deviceId: string | null;
  observedAt: string;
  updatedAt: string;
};

export function createMemoryCompanionStore(options?: {
  gggAccountToUser?: Map<string, string>;
}): CompanionStore {
  const devices = new Map<string, MemoryDevice>();
  const linkCodes = new Map<string, MemoryLinkCode>();
  const syncOps = new Map<string, string>();
  const states = new Map<string, MemoryState>();
  const areaEvents: Array<Record<string, unknown>> = [];
  const characters = new Map<string, MemoryCharacter>();
  const gear = new Map<string, MemoryGear>();
  const bonusProgress = new Map<string, { userId: string; bonusId: string; done: boolean; updatedAt: string }>();
  const gggAccountToUser = options?.gggAccountToUser ?? new Map<string, string>([
    ["a1b2c3d4-e5f6-7890-abcd-ef1234567890", MOCK_USER.id]
  ]);

  function createDeviceRecord(userId: string, deviceName?: string, appVersion?: string) {
    const deviceId = randomUUID();
    const deviceToken = generateDeviceToken();
    const now = new Date().toISOString();
    devices.set(deviceId, {
      id: deviceId,
      userId,
      name: deviceName ?? "Luminarch Companion PC",
      tokenHash: sha256Hex(deviceToken),
      appVersion: appVersion ?? null,
      createdAt: now,
      lastSeenAt: now,
      revokedAt: null
    });
    return { deviceId, deviceToken, userId };
  }

  return {
    async createLinkCode(userId) {
      const code = generateLinkCode();
      const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS).toISOString();
      const codeHash = sha256Hex(normalizeLinkCode(code));
      linkCodes.set(codeHash, {
        id: randomUUID(),
        userId,
        codeHash,
        expiresAt,
        consumedAt: null
      });
      return { code, expiresAt };
    },

    async consumeLinkCodeAndCreateDevice({ code, deviceName, appVersion }) {
      const hash = sha256Hex(normalizeLinkCode(code));
      const row = linkCodes.get(hash);
      if (!row || row.consumedAt || Date.parse(row.expiresAt) <= Date.now()) {
        return null;
      }
      row.consumedAt = new Date().toISOString();
      return createDeviceRecord(row.userId, deviceName, appVersion);
    },

    async createDeviceForUser({ userId, deviceName, appVersion }) {
      return createDeviceRecord(userId, deviceName, appVersion);
    },

    async findUserIdByGggAccountId(gggAccountId) {
      return gggAccountToUser.get(gggAccountId) ?? null;
    },

    async authenticateDevice(deviceToken) {
      const tokenHash = sha256Hex(deviceToken);
      for (const device of devices.values()) {
        if (device.tokenHash === tokenHash && !device.revokedAt) {
          device.lastSeenAt = new Date().toISOString();
          return { deviceId: device.id, userId: device.userId, name: device.name };
        }
      }
      return null;
    },

    async listDevices(userId) {
      return [...devices.values()]
        .filter((d) => d.userId === userId)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .map((d) => ({
          id: d.id,
          name: d.name,
          appVersion: d.appVersion,
          createdAt: d.createdAt,
          lastSeenAt: d.lastSeenAt,
          revokedAt: d.revokedAt
        }));
    },

    async revokeDevice(userId, deviceId) {
      const device = devices.get(deviceId);
      if (!device || device.userId !== userId) return false;
      device.revokedAt = new Date().toISOString();
      return true;
    },

    async applySyncBatch({ device, body }) {
      const now = new Date().toISOString();
      const storedDevice = devices.get(device.deviceId);
      if (storedDevice) {
        storedDevice.lastSeenAt = now;
        if (body.appVersion) storedDevice.appVersion = body.appVersion;
      }

      const results: SyncOpResult[] = [];
      for (const op of body.ops) {
        if (syncOps.has(op.opId)) {
          results.push({ opId: op.opId, result: "duplicate" });
          continue;
        }
        const outcome = applyMemoryOp({
          op,
          device,
          now,
          states,
          areaEvents,
          characters,
          gear,
          bonusProgress
        });
        syncOps.set(op.opId, outcome.result);
        results.push(outcome);
      }

      const cursorMs = body.cursor ? Date.parse(body.cursor) : 0;
      const changedCharacters = [...characters.values()]
        .filter((c) => c.userId === device.userId && Date.parse(c.updatedAt) > cursorMs)
        .map((c) => ({ ...c }));
      const changedGear = [...gear.values()]
        .filter((g) => g.userId === device.userId && Date.parse(g.updatedAt) > cursorMs)
        .map((g) => ({ ...g }));
      const changedBonuses = [...bonusProgress.values()]
        .filter((b) => b.userId === device.userId && Date.parse(b.updatedAt) > cursorMs)
        .map((b) => ({ bonusId: b.bonusId, done: b.done, updatedAt: b.updatedAt }));

      const catalog = await getCatalog();
      return {
        results,
        changes: {
          characters: changedCharacters,
          gear: changedGear,
          bonusProgress: changedBonuses
        },
        nextCursor: now,
        catalogVersion: catalog.sourceCommit
      };
    },

    async getCompanionContext(userId) {
      const state = states.get(userId) ?? null;
      let activeCharacter: CompanionContextResponse["activeCharacter"] = null;
      const explicitChar = state?.activeCharacterId ? characters.get(state.activeCharacterId) : null;
      const chosenChar =
        (explicitChar && explicitChar.userId === userId && !explicitChar.deletedAt ? explicitChar : null) ??
        [...characters.values()].find((c) => c.userId === userId && c.isActive && !c.deletedAt) ??
        null;

      if (chosenChar) {
        activeCharacter = {
          id: chosenChar.id,
          name: chosenChar.name,
          class: chosenChar.class,
          ascendancy: chosenChar.ascendancy,
          level: chosenChar.level,
          mainSkill: chosenChar.mainSkill,
          league: chosenChar.league
        };
      }

      const doneMap = new Map<string, boolean>();
      for (const b of bonusProgress.values()) {
        if (b.userId === userId) doneMap.set(b.bonusId, b.done);
      }

      return buildContextResponse({
        state: state
          ? {
              areaId: state.areaId,
              areaLevel: state.areaLevel,
              activeCharacterId: state.activeCharacterId,
              observedAt: state.observedAt
            }
          : null,
        activeCharacter,
        bonusDoneById: doneMap
      });
    },

    async listCharacters(userId) {
      return [...characters.values()]
        .filter((c) => c.userId === userId && !c.deletedAt)
        .sort((a, b) => Number(b.isActive) - Number(a.isActive) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
        .map((c) => ({
          id: c.id,
          name: c.name,
          class: c.class,
          ascendancy: c.ascendancy,
          level: c.level,
          mainSkill: c.mainSkill,
          supportGems: c.supportGems.filter((s): s is string => typeof s === "string"),
          league: c.league,
          isActive: c.isActive,
          gggCharacterId: c.gggCharacterId,
          revision: c.revision,
          updatedAt: c.updatedAt
        }));
    },

    async upsertManualCharacter(userId, input) {
      const now = new Date().toISOString();
      const id = input.id ?? randomUUID();
      const existing = characters.get(id);
      if (existing && existing.userId !== userId) {
        throw new Error("Forbidden character id");
      }

      const isActive = input.isActive !== undefined ? input.isActive : true;
      if (isActive) {
        for (const c of characters.values()) {
          if (c.userId === userId && c.id !== id && c.isActive) {
            c.isActive = false;
          }
        }
      }

      const record: MemoryCharacter = {
        id,
        userId,
        name: input.name,
        class: input.class !== undefined ? input.class : existing?.class ?? null,
        ascendancy: input.ascendancy !== undefined ? input.ascendancy : existing?.ascendancy ?? null,
        level: input.level !== undefined ? input.level : existing?.level ?? null,
        mainSkill: input.mainSkill !== undefined ? input.mainSkill : existing?.mainSkill ?? null,
        supportGems: input.supportGems ?? (existing?.supportGems ?? []),
        league: input.league !== undefined ? input.league : existing?.league ?? "Standard",
        isActive,
        gggCharacterId: existing?.gggCharacterId ?? null,
        revision: (existing?.revision ?? 0) + 1,
        updatedAt: now,
        deletedAt: null
      };
      characters.set(id, record);
      return {
        id: record.id,
        name: record.name,
        class: record.class,
        ascendancy: record.ascendancy,
        level: record.level,
        mainSkill: record.mainSkill,
        supportGems: record.supportGems.filter((s): s is string => typeof s === "string"),
        league: record.league,
        isActive: record.isActive,
        gggCharacterId: record.gggCharacterId,
        revision: record.revision,
        updatedAt: record.updatedAt
      };
    },

    async deleteManualCharacter(userId, characterId) {
      const existing = characters.get(characterId);
      if (!existing || existing.userId !== userId || existing.deletedAt) return false;
      const now = new Date().toISOString();
      existing.deletedAt = now;
      existing.isActive = false;
      existing.revision += 1;
      existing.updatedAt = now;
      return true;
    },

    async getCharacterGear(userId, characterId) {
      const char = characters.get(characterId);
      if (!char || char.userId !== userId || char.deletedAt) return null;
      const rows = [...gear.values()].filter(
        (g) => g.userId === userId && g.characterId === characterId && !g.deletedAt
      );
      return assembleCharacterGearResponse(
        {
          id: char.id,
          name: char.name,
          class: char.class,
          ascendancy: char.ascendancy,
          league: char.league,
          level: char.level,
          mainSkill: char.mainSkill,
          supportGems: char.supportGems.filter((s): s is string => typeof s === "string"),
          isActive: char.isActive,
          gggCharacterId: char.gggCharacterId,
          revision: char.revision,
          updatedAt: char.updatedAt
        },
        rows.map((r) => ({
          id: r.id,
          slot: r.slot,
          rawText: r.rawText,
          gggItem: r.gggItem,
          updatedAt: r.updatedAt
        }))
      );
    },

    async upsertManualGearSlot(userId, characterId, slot, rawText) {
      const char = characters.get(characterId);
      if (!char || char.userId !== userId || char.deletedAt) {
        return { ok: false, error: "Character not found." };
      }
      const parsed = parseCopiedItemText(rawText, { slot });
      if (!parsed.ok) return { ok: false, error: parsed.error };

      const existing = [...gear.values()].find(
        (g) => g.userId === userId && g.characterId === characterId && g.slot === slot
      );
      const gearId = existing?.id ?? randomUUID();
      const now = new Date().toISOString();
      const gggItem: GggItem = { ...parsed.gggItem, id: gearId, inventoryId: slot };

      gear.set(gearId, {
        id: gearId,
        userId,
        characterId,
        slot,
        rawText,
        gameLang: parsed.gameLang,
        parsed: parsed.parsed as Record<string, unknown>,
        gggItem: gggItem as unknown as Record<string, unknown>,
        revision: (existing?.revision ?? 0) + 1,
        updatedAt: now,
        deletedAt: null
      });

      return { ok: true, gearId, gggItem };
    },

    async deleteManualGearSlot(userId, characterId, slot) {
      const existing = [...gear.values()].find(
        (g) => g.userId === userId && g.characterId === characterId && g.slot === slot && !g.deletedAt
      );
      if (!existing) return false;
      const now = new Date().toISOString();
      existing.deletedAt = now;
      existing.revision += 1;
      existing.updatedAt = now;
      return true;
    }
  };
}

function applyMemoryOp(ctx: {
  op: SyncOpInput;
  device: AuthenticatedDevice;
  now: string;
  states: Map<string, MemoryState>;
  areaEvents: Array<Record<string, unknown>>;
  characters: Map<string, MemoryCharacter>;
  gear: Map<string, MemoryGear>;
  bonusProgress: Map<string, { userId: string; bonusId: string; done: boolean; updatedAt: string }>;
}): SyncOpResult {
  const { op, device, now } = ctx;
  const p = op.payload;

  if (op.entity === "area_event") {
    const id = asString(p.id) ?? randomUUID();
    const eventType = asString(p.eventType) ?? "area";
    const areaId = asString(p.areaId);
    const areaLevel = asNumber(p.areaLevel);
    const occurredAt = asIsoDate(p.occurredAt, now);

    ctx.areaEvents.push({
      id,
      userId: device.userId,
      deviceId: device.deviceId,
      areaId,
      areaLevel,
      eventType,
      characterName: asString(p.characterName),
      occurredAt
    });

    if (eventType === "area" && areaId) {
      const prev = ctx.states.get(device.userId);
      if (!prev || Date.parse(occurredAt) >= Date.parse(prev.observedAt)) {
        ctx.states.set(device.userId, {
          userId: device.userId,
          areaId,
          areaLevel,
          activeCharacterId: prev?.activeCharacterId ?? null,
          deviceId: device.deviceId,
          observedAt: occurredAt,
          updatedAt: now
        });
      }
    }
    return { opId: op.opId, result: "applied" };
  }

  if (op.entity === "state") {
    const observedAt = asIsoDate(p.observedAt ?? p.updatedAt, now);
    const prev = ctx.states.get(device.userId);
    if (!prev || Date.parse(observedAt) >= Date.parse(prev.observedAt)) {
      const activeCharId = asString(p.activeCharacterId);
      ctx.states.set(device.userId, {
        userId: device.userId,
        areaId: asString(p.areaId) ?? prev?.areaId ?? null,
        areaLevel: asNumber(p.areaLevel) ?? prev?.areaLevel ?? null,
        activeCharacterId: isUuid(activeCharId) ? activeCharId : prev?.activeCharacterId ?? null,
        deviceId: device.deviceId,
        observedAt,
        updatedAt: now
      });
    }
    return { opId: op.opId, result: "applied" };
  }

  if (op.entity === "bonus") {
    const bonusId = asString(p.bonusId);
    if (!bonusId) return { opId: op.opId, result: "rejected", error: "Missing bonusId" };
    ctx.bonusProgress.set(`${device.userId}:${bonusId}`, {
      userId: device.userId,
      bonusId,
      done: Boolean(p.done),
      updatedAt: asIsoDate(p.updatedAt, now)
    });
    return { opId: op.opId, result: "applied" };
  }

  if (op.entity === "character") {
    const id = asString(p.id);
    if (!isUuid(id)) return { opId: op.opId, result: "rejected", error: "Invalid character id" };
    const existing = ctx.characters.get(id);
    if (existing && existing.userId !== device.userId) {
      return { opId: op.opId, result: "rejected", error: "Forbidden character id" };
    }
    if (existing && typeof op.baseRevision === "number" && existing.revision > op.baseRevision) {
      return {
        opId: op.opId,
        result: "conflict",
        server: { revision: existing.revision, payload: { ...existing } }
      };
    }

    const isActive = op.op === "delete" ? false : Boolean(p.isActive);
    if (isActive) {
      for (const char of ctx.characters.values()) {
        if (char.userId === device.userId && char.id !== id && char.isActive) {
          char.isActive = false;
        }
      }
    }

    const nextRevision = (existing?.revision ?? 0) + 1;
    const record: MemoryCharacter = {
      id,
      userId: device.userId,
      name: asString(p.name) ?? existing?.name ?? "Exile",
      class: asString(p.class) ?? existing?.class ?? null,
      ascendancy: asString(p.ascendancy) ?? existing?.ascendancy ?? null,
      level: asNumber(p.level) ?? existing?.level ?? null,
      mainSkill: asString(p.mainSkill) ?? existing?.mainSkill ?? null,
      supportGems: Array.isArray(p.supportGems) ? p.supportGems : existing?.supportGems ?? [],
      league: asString(p.league) ?? existing?.league ?? null,
      isActive,
      gggCharacterId: asString(p.gggCharacterId) ?? existing?.gggCharacterId ?? null,
      revision: nextRevision,
      updatedAt: now,
      deletedAt: op.op === "delete" ? now : null
    };
    ctx.characters.set(id, record);
    return { opId: op.opId, result: "applied" };
  }

  if (op.entity === "gear") {
    const id = asString(p.id);
    const characterId = asString(p.characterId);
    const slot = asString(p.slot);
    if (!isUuid(id) || !isUuid(characterId) || !slot) {
      return { opId: op.opId, result: "rejected", error: "Invalid gear payload" };
    }
    const existing = ctx.gear.get(id);
    if (existing && existing.userId !== device.userId) {
      return { opId: op.opId, result: "rejected", error: "Forbidden gear id" };
    }
    if (existing && typeof op.baseRevision === "number" && existing.revision > op.baseRevision) {
      return {
        opId: op.opId,
        result: "conflict",
        server: { revision: existing.revision, payload: { ...existing } }
      };
    }

    const nextRevision = (existing?.revision ?? 0) + 1;
    ctx.gear.set(id, {
      id,
      userId: device.userId,
      characterId,
      slot,
      rawText: typeof p.rawText === "string" ? p.rawText : existing?.rawText ?? "",
      gameLang: asString(p.gameLang) ?? existing?.gameLang ?? null,
      parsed:
        p.parsed && typeof p.parsed === "object"
          ? (p.parsed as Record<string, unknown>)
          : existing?.parsed ?? {},
      gggItem:
        p.gggItem && typeof p.gggItem === "object"
          ? (p.gggItem as Record<string, unknown>)
          : existing?.gggItem ?? null,
      revision: nextRevision,
      updatedAt: now,
      deletedAt: op.op === "delete" ? now : null
    });
    return { opId: op.opId, result: "applied" };
  }

  return { opId: op.opId, result: "rejected", error: "Unsupported entity" };
}

export function createSupabaseCompanionStore(): CompanionStore {
  return {
    async createLinkCode(userId) {
      const supabase = createServiceClient();
      const code = generateLinkCode();
      const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS).toISOString();
      const codeHash = sha256Hex(normalizeLinkCode(code));

      const { error } = await supabase.from("device_link_codes").insert({
        user_id: userId,
        code_hash: codeHash,
        expires_at: expiresAt
      });
      if (error) throw error;
      return { code, expiresAt };
    },

    async consumeLinkCodeAndCreateDevice({ code, deviceName, appVersion }) {
      const supabase = createServiceClient();
      const codeHash = sha256Hex(normalizeLinkCode(code));
      const now = new Date().toISOString();

      const { data: linkRow, error } = await supabase
        .from("device_link_codes")
        .select("id, user_id")
        .eq("code_hash", codeHash)
        .is("consumed_at", null)
        .gt("expires_at", now)
        .maybeSingle();

      if (error || !linkRow) return null;

      const { data: updated, error: consumeError } = await supabase
        .from("device_link_codes")
        .update({ consumed_at: now })
        .eq("id", linkRow.id)
        .is("consumed_at", null)
        .select("id")
        .maybeSingle();

      if (consumeError || !updated) return null;

      return this.createDeviceForUser({
        userId: linkRow.user_id,
        deviceName,
        appVersion
      });
    },

    async createDeviceForUser({ userId, deviceName, appVersion }) {
      const supabase = createServiceClient();
      const deviceToken = generateDeviceToken();
      const tokenHash = sha256Hex(deviceToken);
      const now = new Date().toISOString();

      const { data, error } = await supabase
        .from("companion_devices")
        .insert({
          user_id: userId,
          name: deviceName ?? "Luminarch Companion PC",
          token_hash: tokenHash,
          app_version: appVersion ?? null,
          last_seen_at: now
        })
        .select("id")
        .single();

      if (error || !data) throw error ?? new Error("Unable to create companion device.");
      return { deviceId: data.id, deviceToken, userId };
    },

    async findUserIdByGggAccountId(gggAccountId) {
      const supabase = createServiceClient();
      const { data, error } = await supabase
        .from("ggg_connections")
        .select("user_id")
        .eq("ggg_account_id", gggAccountId)
        .is("disconnected_at", null)
        .order("connected_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error || !data) return null;
      return data.user_id;
    },

    async authenticateDevice(deviceToken) {
      const supabase = createServiceClient();
      const tokenHash = sha256Hex(deviceToken);

      const { data, error } = await supabase
        .from("companion_devices")
        .select("id, user_id, name")
        .eq("token_hash", tokenHash)
        .is("revoked_at", null)
        .maybeSingle();

      if (error || !data) return null;

      await supabase
        .from("companion_devices")
        .update({ last_seen_at: new Date().toISOString() })
        .eq("id", data.id);

      return { deviceId: data.id, userId: data.user_id, name: data.name };
    },

    async listDevices(userId) {
      const supabase = createServiceClient();
      const { data, error } = await supabase
        .from("companion_devices")
        .select("id, name, app_version, created_at, last_seen_at, revoked_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data ?? []).map((row) => ({
        id: row.id,
        name: row.name,
        appVersion: row.app_version,
        createdAt: row.created_at,
        lastSeenAt: row.last_seen_at,
        revokedAt: row.revoked_at
      }));
    },

    async revokeDevice(userId, deviceId) {
      const supabase = createServiceClient();
      const { data, error } = await supabase
        .from("companion_devices")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", deviceId)
        .eq("user_id", userId)
        .is("revoked_at", null)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      return Boolean(data);
    },

    async applySyncBatch({ device, body }) {
      const supabase = createServiceClient();
      const now = new Date().toISOString();

      await supabase
        .from("companion_devices")
        .update({
          last_seen_at: now,
          ...(body.appVersion ? { app_version: body.appVersion } : {})
        })
        .eq("id", device.deviceId);

      const results: SyncOpResult[] = [];
      for (const op of body.ops) {
        const { data: seen } = await supabase
          .from("companion_sync_ops")
          .select("op_id")
          .eq("op_id", op.opId)
          .maybeSingle();

        if (seen) {
          results.push({ opId: op.opId, result: "duplicate" });
          continue;
        }

        const outcome = await applySupabaseOp(supabase, device, op, now);
        await supabase.from("companion_sync_ops").upsert(
          {
            op_id: op.opId,
            device_id: device.deviceId,
            result: outcome.result
          },
          { onConflict: "op_id", ignoreDuplicates: true }
        );
        results.push(outcome);
      }

      const cursor = body.cursor ?? "1970-01-01T00:00:00.000Z";
      const [charsRes, gearRes, bonusRes] = await Promise.all([
        supabase
          .from("companion_characters")
          .select("*")
          .eq("user_id", device.userId)
          .gt("updated_at", cursor),
        supabase
          .from("companion_gear")
          .select("*")
          .eq("user_id", device.userId)
          .gt("updated_at", cursor),
        supabase
          .from("companion_bonus_progress")
          .select("bonus_id, done, updated_at")
          .eq("user_id", device.userId)
          .gt("updated_at", cursor)
      ]);

      const catalog = await getCatalog();
      return {
        results,
        changes: {
          characters: (charsRes.data ?? []) as Record<string, unknown>[],
          gear: (gearRes.data ?? []) as Record<string, unknown>[],
          bonusProgress: (bonusRes.data ?? []).map((b) => ({
            bonusId: b.bonus_id,
            done: Boolean(b.done),
            updatedAt: b.updated_at
          }))
        },
        nextCursor: now,
        catalogVersion: catalog.sourceCommit
      };
    },

    async getCompanionContext(userId) {
      const supabase = createServiceClient();
      const [stateRes, charsRes, bonusRes] = await Promise.all([
        supabase
          .from("companion_state")
          .select("area_id, area_level, active_character_id, observed_at")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("companion_characters")
          .select("id, name, class, ascendancy, level, main_skill, league, is_active, deleted_at")
          .eq("user_id", userId)
          .is("deleted_at", null),
        supabase
          .from("companion_bonus_progress")
          .select("bonus_id, done")
          .eq("user_id", userId)
      ]);

      const stateRow = stateRes.data;
      const activeCharRow =
        (stateRow?.active_character_id
          ? (charsRes.data ?? []).find((c) => c.id === stateRow.active_character_id)
          : null) ??
        (charsRes.data ?? []).find((c) => c.is_active) ??
        null;

      const doneMap = new Map<string, boolean>();
      for (const b of bonusRes.data ?? []) {
        doneMap.set(b.bonus_id, Boolean(b.done));
      }

      return buildContextResponse({
        state: stateRow
          ? {
              areaId: stateRow.area_id,
              areaLevel: stateRow.area_level,
              activeCharacterId: stateRow.active_character_id,
              observedAt: stateRow.observed_at
            }
          : null,
        activeCharacter: activeCharRow
          ? {
              id: activeCharRow.id,
              name: activeCharRow.name,
              class: activeCharRow.class,
              ascendancy: activeCharRow.ascendancy,
              level: activeCharRow.level,
              mainSkill: activeCharRow.main_skill,
              league: activeCharRow.league
            }
          : null,
        bonusDoneById: doneMap
      });
    },

    async listCharacters(userId) {
      const supabase = createServiceClient();
      const { data, error } = await supabase
        .from("companion_characters")
        .select("id, name, class, ascendancy, level, main_skill, support_gems, league, is_active, ggg_character_id, revision, updated_at")
        .eq("user_id", userId)
        .is("deleted_at", null)
        .order("is_active", { ascending: false })
        .order("updated_at", { ascending: false });

      if (error) throw error;
      return (data ?? []).map((row) => ({
        id: row.id,
        name: row.name,
        class: row.class,
        ascendancy: row.ascendancy,
        level: row.level,
        mainSkill: row.main_skill,
        supportGems: Array.isArray(row.support_gems)
          ? row.support_gems.filter((s): s is string => typeof s === "string")
          : [],
        league: row.league,
        isActive: Boolean(row.is_active),
        gggCharacterId: row.ggg_character_id,
        revision: Number(row.revision ?? 1),
        updatedAt: row.updated_at
      }));
    },

    async upsertManualCharacter(userId, input) {
      const supabase = createServiceClient();
      const now = new Date().toISOString();
      const id = input.id ?? randomUUID();

      const { data: existing } = await supabase
        .from("companion_characters")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (existing && existing.user_id !== userId) {
        throw new Error("Forbidden character id");
      }

      const isActive = input.isActive !== undefined ? input.isActive : true;
      if (isActive) {
        await supabase
          .from("companion_characters")
          .update({ is_active: false })
          .eq("user_id", userId)
          .neq("id", id)
          .eq("is_active", true);
      }

      const nextRow = {
        id,
        user_id: userId,
        name: input.name,
        class: input.class !== undefined ? input.class : existing?.class ?? null,
        ascendancy: input.ascendancy !== undefined ? input.ascendancy : existing?.ascendancy ?? null,
        level: input.level !== undefined ? input.level : existing?.level ?? null,
        main_skill: input.mainSkill !== undefined ? input.mainSkill : existing?.main_skill ?? null,
        support_gems: input.supportGems ?? existing?.support_gems ?? [],
        league: input.league !== undefined ? input.league : existing?.league ?? "Standard",
        is_active: isActive,
        ggg_character_id: existing?.ggg_character_id ?? null,
        revision: (existing?.revision ?? 0) + 1,
        updated_at: now,
        deleted_at: null
      };

      const { error } = await supabase
        .from("companion_characters")
        .upsert(nextRow, { onConflict: "id" });
      if (error) throw error;

      return {
        id: nextRow.id,
        name: nextRow.name,
        class: nextRow.class,
        ascendancy: nextRow.ascendancy,
        level: nextRow.level,
        mainSkill: nextRow.main_skill,
        supportGems: Array.isArray(nextRow.support_gems)
          ? nextRow.support_gems.filter((s): s is string => typeof s === "string")
          : [],
        league: nextRow.league,
        isActive: nextRow.is_active,
        gggCharacterId: nextRow.ggg_character_id,
        revision: nextRow.revision,
        updatedAt: nextRow.updated_at
      };
    },

    async deleteManualCharacter(userId, characterId) {
      const supabase = createServiceClient();
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from("companion_characters")
        .update({ deleted_at: now, is_active: false, updated_at: now })
        .eq("id", characterId)
        .eq("user_id", userId)
        .is("deleted_at", null)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      return Boolean(data);
    },

    async getCharacterGear(userId, characterId) {
      const supabase = createServiceClient();
      const [charRes, gearRes] = await Promise.all([
        supabase
          .from("companion_characters")
          .select("id, name, class, ascendancy, level, main_skill, support_gems, league, is_active, ggg_character_id, revision, updated_at")
          .eq("id", characterId)
          .eq("user_id", userId)
          .is("deleted_at", null)
          .maybeSingle(),
        supabase
          .from("companion_gear")
          .select("id, slot, raw_text, ggg_item, updated_at")
          .eq("character_id", characterId)
          .eq("user_id", userId)
          .is("deleted_at", null)
      ]);

      if (charRes.error || !charRes.data) return null;
      const charRow = charRes.data;
      return assembleCharacterGearResponse(
        {
          id: charRow.id,
          name: charRow.name,
          class: charRow.class,
          ascendancy: charRow.ascendancy,
          league: charRow.league,
          level: charRow.level,
          mainSkill: charRow.main_skill,
          supportGems: Array.isArray(charRow.support_gems)
            ? charRow.support_gems.filter((s): s is string => typeof s === "string")
            : [],
          isActive: Boolean(charRow.is_active),
          gggCharacterId: charRow.ggg_character_id,
          revision: Number(charRow.revision ?? 1),
          updatedAt: charRow.updated_at
        },
        (gearRes.data ?? []).map((g) => ({
          id: g.id,
          slot: g.slot,
          rawText: g.raw_text,
          gggItem: g.ggg_item as Record<string, unknown> | null,
          updatedAt: g.updated_at
        }))
      );
    },

    async upsertManualGearSlot(userId, characterId, slot, rawText) {
      const supabase = createServiceClient();
      const { data: charRow } = await supabase
        .from("companion_characters")
        .select("id")
        .eq("id", characterId)
        .eq("user_id", userId)
        .is("deleted_at", null)
        .maybeSingle();

      if (!charRow) return { ok: false, error: "Character not found." };

      const parsed = parseCopiedItemText(rawText, { slot });
      if (!parsed.ok) return { ok: false, error: parsed.error };

      const { data: existing } = await supabase
        .from("companion_gear")
        .select("id, revision")
        .eq("character_id", characterId)
        .eq("slot", slot)
        .maybeSingle();

      const gearId = existing?.id ?? randomUUID();
      const now = new Date().toISOString();
      const gggItem: GggItem = { ...parsed.gggItem, id: gearId, inventoryId: slot };

      const { error } = await supabase.from("companion_gear").upsert(
        {
          id: gearId,
          user_id: userId,
          character_id: characterId,
          slot,
          raw_text: rawText,
          game_lang: parsed.gameLang,
          parsed: parsed.parsed,
          ggg_item: gggItem,
          revision: (existing?.revision ?? 0) + 1,
          updated_at: now,
          deleted_at: null
        },
        { onConflict: "character_id,slot" }
      );
      if (error) return { ok: false, error: error.message };
      return { ok: true, gearId, gggItem };
    },

    async deleteManualGearSlot(userId, characterId, slot) {
      const supabase = createServiceClient();
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from("companion_gear")
        .update({ deleted_at: now, updated_at: now })
        .eq("character_id", characterId)
        .eq("user_id", userId)
        .eq("slot", slot)
        .is("deleted_at", null)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      return Boolean(data);
    }
  };
}

function assembleCharacterGearResponse(
  char: CompanionCharacterSummary,
  gearRows: Array<{
    id: string;
    slot: string;
    rawText: string;
    gggItem: Record<string, unknown> | null;
    updatedAt: string;
  }>
): CompanionCharacterGearResponse {
  const equipment: GggItem[] = [];
  const modDetails: Record<string, ItemModDetail[]> = {};
  let latestUpdated = char.updatedAt;

  for (const row of gearRows) {
    if (Date.parse(row.updatedAt) > Date.parse(latestUpdated)) {
      latestUpdated = row.updatedAt;
    }

    const reparsed = parseCopiedItemText(row.rawText, {
      id: row.id,
      slot: row.slot as CompanionSlot
    });

    if (reparsed.ok) {
      equipment.push(reparsed.gggItem);
      modDetails[row.id] = reparsed.modDetails;
    } else if (row.gggItem) {
      equipment.push({
        ...(row.gggItem as unknown as GggItem),
        id: row.id,
        inventoryId: row.slot as CompanionSlot
      });
    }
  }

  return {
    character: {
      id: char.id,
      name: char.name,
      realm: "poe2",
      class: char.class,
      ascendancy: char.ascendancy,
      league: char.league,
      level: char.level,
      mainSkill: char.mainSkill,
      supportGems: char.supportGems,
      equipment,
      jewels: [],
      skills: [],
      passives: null,
      metadata: { version: "poe2", source: "companion-manual" }
    },
    modDetails,
    updatedAt: latestUpdated
  };
}

async function applySupabaseOp(
  supabase: ReturnType<typeof createServiceClient>,
  device: AuthenticatedDevice,
  op: SyncOpInput,
  now: string
): Promise<SyncOpResult> {
  const p = op.payload;

  if (op.entity === "area_event") {
    const id = asString(p.id);
    const eventId = isUuid(id) ? id : randomUUID();
    const eventType = asString(p.eventType) ?? "area";
    const areaId = asString(p.areaId);
    const areaLevel = asNumber(p.areaLevel);
    const occurredAt = asIsoDate(p.occurredAt, now);

    const { error: insertErr } = await supabase.from("companion_area_events").upsert(
      {
        id: eventId,
        user_id: device.userId,
        device_id: device.deviceId,
        area_id: areaId,
        area_level: areaLevel,
        event_type: eventType,
        character_name: asString(p.characterName),
        occurred_at: occurredAt
      },
      { onConflict: "id", ignoreDuplicates: true }
    );
    if (insertErr) return { opId: op.opId, result: "rejected", error: insertErr.message };

    if (eventType === "area" && areaId) {
      const { data: current } = await supabase
        .from("companion_state")
        .select("observed_at, active_character_id")
        .eq("user_id", device.userId)
        .maybeSingle();

      if (!current || Date.parse(occurredAt) >= Date.parse(current.observed_at)) {
        await supabase.from("companion_state").upsert(
          {
            user_id: device.userId,
            area_id: areaId,
            area_level: areaLevel,
            active_character_id: current?.active_character_id ?? null,
            device_id: device.deviceId,
            observed_at: occurredAt,
            updated_at: now
          },
          { onConflict: "user_id" }
        );
      }
    }

    return { opId: op.opId, result: "applied" };
  }

  if (op.entity === "state") {
    const observedAt = asIsoDate(p.observedAt ?? p.updatedAt, now);
    const { data: current } = await supabase
      .from("companion_state")
      .select("area_id, area_level, active_character_id, observed_at")
      .eq("user_id", device.userId)
      .maybeSingle();

    if (!current || Date.parse(observedAt) >= Date.parse(current.observed_at)) {
      const activeCharId = asString(p.activeCharacterId);
      await supabase.from("companion_state").upsert(
        {
          user_id: device.userId,
          area_id: asString(p.areaId) ?? current?.area_id ?? null,
          area_level: asNumber(p.areaLevel) ?? current?.area_level ?? null,
          active_character_id: isUuid(activeCharId) ? activeCharId : current?.active_character_id ?? null,
          device_id: device.deviceId,
          observed_at: observedAt,
          updated_at: now
        },
        { onConflict: "user_id" }
      );
    }
    return { opId: op.opId, result: "applied" };
  }

  if (op.entity === "bonus") {
    const bonusId = asString(p.bonusId);
    if (!bonusId) return { opId: op.opId, result: "rejected", error: "Missing bonusId" };
    const { error } = await supabase.from("companion_bonus_progress").upsert(
      {
        user_id: device.userId,
        bonus_id: bonusId,
        done: Boolean(p.done),
        updated_at: asIsoDate(p.updatedAt, now)
      },
      { onConflict: "user_id,bonus_id" }
    );
    if (error) return { opId: op.opId, result: "rejected", error: error.message };
    return { opId: op.opId, result: "applied" };
  }

  if (op.entity === "character") {
    const id = asString(p.id);
    if (!isUuid(id)) return { opId: op.opId, result: "rejected", error: "Invalid character id" };

    const { data: existing } = await supabase
      .from("companion_characters")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (existing && existing.user_id !== device.userId) {
      return { opId: op.opId, result: "rejected", error: "Forbidden character id" };
    }
    if (existing && typeof op.baseRevision === "number" && existing.revision > op.baseRevision) {
      return {
        opId: op.opId,
        result: "conflict",
        server: { revision: existing.revision, payload: existing as Record<string, unknown> }
      };
    }

    const isActive = op.op === "delete" ? false : Boolean(p.isActive);
    if (isActive) {
      await supabase
        .from("companion_characters")
        .update({ is_active: false })
        .eq("user_id", device.userId)
        .neq("id", id)
        .eq("is_active", true);
    }

    const { error } = await supabase.from("companion_characters").upsert(
      {
        id,
        user_id: device.userId,
        name: asString(p.name) ?? existing?.name ?? "Exile",
        class: asString(p.class) ?? existing?.class ?? null,
        ascendancy: asString(p.ascendancy) ?? existing?.ascendancy ?? null,
        level: asNumber(p.level) ?? existing?.level ?? null,
        main_skill: asString(p.mainSkill) ?? existing?.main_skill ?? null,
        support_gems: Array.isArray(p.supportGems) ? p.supportGems : existing?.support_gems ?? [],
        league: asString(p.league) ?? existing?.league ?? null,
        is_active: isActive,
        ggg_character_id: asString(p.gggCharacterId) ?? existing?.ggg_character_id ?? null,
        revision: (existing?.revision ?? 0) + 1,
        updated_at: now,
        deleted_at: op.op === "delete" ? now : null
      },
      { onConflict: "id" }
    );
    if (error) return { opId: op.opId, result: "rejected", error: error.message };
    return { opId: op.opId, result: "applied" };
  }

  if (op.entity === "gear") {
    const id = asString(p.id);
    const characterId = asString(p.characterId);
    const slot = asString(p.slot);
    if (!isUuid(id) || !isUuid(characterId) || !slot) {
      return { opId: op.opId, result: "rejected", error: "Invalid gear payload" };
    }

    const { data: existing } = await supabase
      .from("companion_gear")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (existing && existing.user_id !== device.userId) {
      return { opId: op.opId, result: "rejected", error: "Forbidden gear id" };
    }
    if (existing && typeof op.baseRevision === "number" && existing.revision > op.baseRevision) {
      return {
        opId: op.opId,
        result: "conflict",
        server: { revision: existing.revision, payload: existing as Record<string, unknown> }
      };
    }

    const { error } = await supabase.from("companion_gear").upsert(
      {
        id,
        user_id: device.userId,
        character_id: characterId,
        slot,
        raw_text: typeof p.rawText === "string" ? p.rawText : existing?.raw_text ?? "",
        game_lang: asString(p.gameLang) ?? existing?.game_lang ?? null,
        parsed: p.parsed && typeof p.parsed === "object" ? p.parsed : existing?.parsed ?? {},
        ggg_item: p.gggItem && typeof p.gggItem === "object" ? p.gggItem : existing?.ggg_item ?? null,
        revision: (existing?.revision ?? 0) + 1,
        updated_at: now,
        deleted_at: op.op === "delete" ? now : null
      },
      { onConflict: "character_id,slot" }
    );
    if (error) return { opId: op.opId, result: "rejected", error: error.message };
    return { opId: op.opId, result: "applied" };
  }

  return { opId: op.opId, result: "rejected", error: "Unsupported entity" };
}

let cachedMemoryStore: CompanionStore | null = null;
let cachedSupabaseStore: CompanionStore | null = null;

export function getCompanionStore(): CompanionStore {
  if (isMockMode()) {
    cachedMemoryStore ??= createMemoryCompanionStore();
    return cachedMemoryStore;
  }
  cachedSupabaseStore ??= createSupabaseCompanionStore();
  return cachedSupabaseStore;
}
