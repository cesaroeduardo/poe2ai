import type { CompanionCopiedItem } from "./types";

export type PriceCheckPreset = "crafting-base" | "quick" | "broad-10" | "exact" | "roll-80" | "roll-70";

export type PriceCheckOnlineStatus = "securable" | "online" | "any";
export type PriceCheckCurrency = "" | "exalted" | "divine" | "chaos" | "regal";
export type PriceCheckIndexedAge = "" | "1hour" | "3hours" | "12hours" | "1day" | "3days" | "1week";
export type PriceCheckRarityFilter = "" | "normal" | "magic" | "rare" | "unique" | "nonunique";
export type PriceCheckTriState = "any" | "true" | "false";

export type PriceCheckRangeFilter = {
  enabled: boolean;
  min?: number;
  max?: number;
};

export type PriceCheckModFilter = {
  id: string;
  text: string;
  kind: string;
  tier?: number;
  origin?: string | null;
  enabled: boolean;
  value?: number;
  min?: number;
  max?: number;
  /** True when lower numeric rolls are better (e.g. reduced attribute requirements). */
  lowerIsBetter?: boolean;
};

export type PriceCheckFilters = {
  preset: PriceCheckPreset;
  name?: string;
  baseType?: string;
  rarity: PriceCheckRarityFilter;
  corrupted: PriceCheckTriState;
  ilvl: PriceCheckRangeFilter;
  quality: PriceCheckRangeFilter;
  runeSockets: PriceCheckRangeFilter;
  // Equipment stats (weapon / armour)
  armour: PriceCheckRangeFilter;
  evasion: PriceCheckRangeFilter;
  energyShield: PriceCheckRangeFilter;
  dps: PriceCheckRangeFilter;
  pdps: PriceCheckRangeFilter;
  crit: PriceCheckRangeFilter;
  aps: PriceCheckRangeFilter;
  // Mod filters
  mods: PriceCheckModFilter[];
  // Trade options (PoE Overlay style)
  status: PriceCheckOnlineStatus;
  currency: PriceCheckCurrency;
  indexed: PriceCheckIndexedAge;
  collapseByAccount: boolean;
  league?: string;
};

export type PriceCheckRequest = {
  rawText?: string;
  name?: string;
  baseType?: string;
  rarity?: string;
  itemLevel?: number;
  corrupted?: boolean;
  league?: string;
  filters?: PriceCheckFilters;
  forceRefresh?: boolean;
};

function parseFirstNumber(text: string): number | undefined {
  const m = text.match(/([+-]?\d+(?:\.\d+)?)/);
  if (!m) return undefined;
  const v = Number.parseFloat(m[1]);
  return Number.isFinite(v) ? v : undefined;
}

function parseDamageRangeAvg(text: string): number | undefined {
  const ranges = [...text.matchAll(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)/g)];
  if (!ranges.length) return undefined;
  let total = 0;
  for (const r of ranges) {
    total += (Number.parseFloat(r[1]) + Number.parseFloat(r[2])) / 2;
  }
  return total;
}

export function isLowerBetterMod(text: string): boolean {
  return /\b(?:reduced|less)\s+(?:attribute|mana\s+cost|skill\s+cost|flask\s+charges\s+used|charm\s+charges\s+used|chill\s+duration\s+on\s+you|freeze\s+duration\s+on\s+you|ignite\s+duration\s+on\s+you|shock\s+duration\s+on\s+you|bleeding\s+duration\s+on\s+you|poison\s+duration\s+on\s+you|damage\s+taken)/i.test(
    text
  );
}

function scaleBound(value: number, factor: number, lowerIsBetter: boolean): { min?: number; max?: number } {
  const isInt = Number.isInteger(value);
  const abs = Math.abs(value);
  if (lowerIsBetter) {
    const scaled = abs * (2 - factor);
    return { max: isInt ? Math.ceil(scaled) : Number(scaled.toFixed(1)) };
  }
  const scaled = value * factor;
  return { min: isInt ? Math.floor(scaled) : Number(scaled.toFixed(1)) };
}

function normalizeRarity(raw?: string): PriceCheckRarityFilter {
  const r = (raw ?? "").toLowerCase();
  if (r.includes("unique")) return "unique";
  if (r.includes("rare")) return "rare";
  if (r.includes("magic")) return "magic";
  if (r.includes("normal")) return "normal";
  return "";
}

function extractEquipmentStats(item: CompanionCopiedItem): {
  quality?: number;
  runeSockets?: number;
  armour?: number;
  evasion?: number;
  energyShield?: number;
  dps?: number;
  pdps?: number;
  crit?: number;
  aps?: number;
} {
  const parsed = item.parsed as {
    quality?: number;
    sockets?: number;
    properties?: Array<{ label?: string; value?: string }>;
  };

  let armour: number | undefined;
  let evasion: number | undefined;
  let energyShield: number | undefined;
  let physAvg: number | undefined;
  let elemAvg: number | undefined;
  let chaosAvg: number | undefined;
  let crit: number | undefined;
  let aps: number | undefined;

  for (const prop of parsed?.properties ?? []) {
    const label = (prop.label ?? "").toLowerCase();
    const val = prop.value ?? "";
    if (/^armour$|^armadura$/i.test(label)) armour = parseFirstNumber(val);
    else if (/^evasion rating$|^evas[aã]o$/i.test(label)) evasion = parseFirstNumber(val);
    else if (/^energy shield$|^escudo de energia$/i.test(label)) energyShield = parseFirstNumber(val);
    else if (/physical damage|dano f[ií]sico/i.test(label)) physAvg = parseDamageRangeAvg(val);
    else if (/elemental damage|dano elemental/i.test(label)) elemAvg = parseDamageRangeAvg(val);
    else if (/chaos damage|dano de caos/i.test(label)) chaosAvg = parseDamageRangeAvg(val);
    else if (/critical hit chance|chance de acerto cr[ií]tico/i.test(label)) crit = parseFirstNumber(val);
    else if (/attacks per second|ataques por segundo/i.test(label)) aps = parseFirstNumber(val);
  }

  const pdps = physAvg && aps ? Math.round(physAvg * aps) : undefined;
  const totalAvg = (physAvg ?? 0) + (elemAvg ?? 0) + (chaosAvg ?? 0);
  const dps = totalAvg > 0 && aps ? Math.round(totalAvg * aps) : undefined;

  return {
    quality: typeof parsed?.quality === "number" && parsed.quality > 0 ? parsed.quality : undefined,
    runeSockets: typeof parsed?.sockets === "number" && parsed.sockets > 0 ? parsed.sockets : undefined,
    armour,
    evasion,
    energyShield,
    dps,
    pdps,
    crit,
    aps
  };
}

export function createFiltersFromItem(
  item: CompanionCopiedItem,
  preset?: PriceCheckPreset
): PriceCheckFilters {
  const rarity = normalizeRarity(item.rarity);
  const isUnique = rarity === "unique";
  const isNormal = rarity === "normal";
  const defaultPreset: PriceCheckPreset = preset ?? (isUnique ? "broad-10" : isNormal ? "crafting-base" : "quick");
  const equip = extractEquipmentStats(item);

  const mods: PriceCheckModFilter[] = item.modDetails
    .filter((m) => m.text.trim().length > 0)
    .map((m, idx) => {
      const value = parseFirstNumber(m.text);
      const lowerIsBetter = isLowerBetterMod(m.text);
      return {
        id: `mod-${idx}`,
        text: m.text,
        kind: m.kind || "explicit",
        tier: m.tier,
        origin: m.origin ?? null,
        enabled: false,
        value,
        lowerIsBetter
      };
    });

  const base: PriceCheckFilters = {
    preset: defaultPreset,
    name: item.name || undefined,
    baseType: item.base || undefined,
    rarity,
    corrupted: item.corrupted ? "true" : "false",
    ilvl: {
      enabled: Boolean(item.itemLevel && !isUnique),
      min: item.itemLevel ? Math.max(1, item.itemLevel - (isNormal ? 0 : 5)) : undefined
    },
    quality: {
      enabled: Boolean(equip.quality && equip.quality >= 15),
      min: equip.quality
    },
    runeSockets: {
      enabled: Boolean(equip.runeSockets && equip.runeSockets >= 2),
      min: equip.runeSockets
    },
    armour: { enabled: false, min: equip.armour ? Math.floor(equip.armour * 0.9) : undefined },
    evasion: { enabled: false, min: equip.evasion ? Math.floor(equip.evasion * 0.9) : undefined },
    energyShield: { enabled: false, min: equip.energyShield ? Math.floor(equip.energyShield * 0.9) : undefined },
    dps: { enabled: false, min: equip.dps ? Math.floor(equip.dps * 0.9) : undefined },
    pdps: { enabled: false, min: equip.pdps ? Math.floor(equip.pdps * 0.9) : undefined },
    crit: { enabled: false, min: equip.crit },
    aps: { enabled: false, min: equip.aps },
    mods,
    status: "online",
    currency: "",
    indexed: "",
    collapseByAccount: true
  };

  return applyPriceCheckPreset(base, defaultPreset, item.itemLevel);
}

export function applyPriceCheckPreset(
  current: PriceCheckFilters,
  preset: PriceCheckPreset,
  itemLevel?: number
): PriceCheckFilters {
  const isUnique = current.rarity === "unique";

  if (preset === "crafting-base") {
    return {
      ...current,
      preset,
      ilvl: {
        ...current.ilvl,
        enabled: Boolean(itemLevel ?? current.ilvl.min),
        min: itemLevel ?? current.ilvl.min
      },
      mods: current.mods.map((m) => ({ ...m, enabled: false }))
    };
  }

  const factor =
    preset === "exact" ? 1 : preset === "roll-80" ? 0.8 : preset === "roll-70" ? 0.7 : 0.9;

  return {
    ...current,
    preset,
    ilvl: {
      ...current.ilvl,
      enabled: !isUnique && Boolean(itemLevel ?? current.ilvl.min),
      min: itemLevel ? Math.max(1, itemLevel - 5) : current.ilvl.min
    },
    mods: current.mods.map((m, idx) => {
      const shouldEnable =
        preset === "exact" || preset === "roll-80" || preset === "roll-70"
          ? m.value !== undefined && m.kind !== "rune"
          : preset === "broad-10"
            ? m.kind === "explicit" && idx < 4
            : m.kind === "explicit" && idx < 3;
      const bounds =
        m.value !== undefined ? scaleBound(m.value, factor, Boolean(m.lowerIsBetter)) : {};
      return {
        ...m,
        enabled: shouldEnable,
        min: bounds.min,
        max: bounds.max
      };
    })
  };
}

function cleanRange(r?: PriceCheckRangeFilter): { min?: number; max?: number } | undefined {
  if (!r?.enabled) return undefined;
  const out: { min?: number; max?: number } = {};
  if (typeof r.min === "number" && Number.isFinite(r.min)) out.min = r.min;
  if (typeof r.max === "number" && Number.isFinite(r.max)) out.max = r.max;
  return out.min !== undefined || out.max !== undefined ? out : undefined;
}

export function buildTrade2QueryPayload(
  filters: PriceCheckFilters,
  resolveStatId: (text: string, kind?: string) => string | null
): { payload: Record<string, unknown>; unresolvedMods: string[] } {
  const isUnique = filters.rarity === "unique";
  const unresolvedMods: string[] = [];

  const typeFilters: Record<string, unknown> = {};
  if (filters.rarity) {
    typeFilters.rarity = { option: filters.rarity };
  }

  const miscFilters: Record<string, unknown> = {};
  const ilvl = cleanRange(filters.ilvl);
  if (ilvl) miscFilters.ilvl = ilvl;
  const quality = cleanRange(filters.quality);
  if (quality) miscFilters.quality = quality;
  if (filters.corrupted !== "any") {
    miscFilters.corrupted = { option: filters.corrupted };
  }

  const equipmentFilters: Record<string, unknown> = {};
  const runeSockets = cleanRange(filters.runeSockets);
  if (runeSockets) equipmentFilters.rune_sockets = runeSockets;
  const armour = cleanRange(filters.armour);
  if (armour) equipmentFilters.ar = armour;
  const evasion = cleanRange(filters.evasion);
  if (evasion) equipmentFilters.ev = evasion;
  const es = cleanRange(filters.energyShield);
  if (es) equipmentFilters.es = es;
  const dps = cleanRange(filters.dps);
  if (dps) equipmentFilters.dps = dps;
  const pdps = cleanRange(filters.pdps);
  if (pdps) equipmentFilters.pdps = pdps;
  const crit = cleanRange(filters.crit);
  if (crit) equipmentFilters.crit = crit;
  const aps = cleanRange(filters.aps);
  if (aps) equipmentFilters.aps = aps;

  const tradeFilters: Record<string, unknown> = {};
  if (filters.currency) {
    tradeFilters.price = { option: filters.currency };
  }
  if (filters.indexed) {
    tradeFilters.indexed = { option: filters.indexed };
  }
  if (filters.collapseByAccount) {
    tradeFilters.collapse = { option: "true" };
  }

  const statFilters: Array<{ id: string; value?: { min?: number; max?: number }; disabled: boolean }> = [];
  for (const mod of filters.mods) {
    if (!mod.enabled) continue;
    const statId = resolveStatId(mod.text, mod.kind);
    if (!statId) {
      unresolvedMods.push(mod.text);
      continue;
    }
    const value: { min?: number; max?: number } = {};
    if (typeof mod.min === "number" && Number.isFinite(mod.min)) value.min = mod.min;
    if (typeof mod.max === "number" && Number.isFinite(mod.max)) value.max = mod.max;
    statFilters.push({
      id: statId,
      ...(value.min !== undefined || value.max !== undefined ? { value } : {}),
      disabled: false
    });
  }

  const queryFilters: Record<string, unknown> = {};
  if (Object.keys(typeFilters).length) queryFilters.type_filters = { filters: typeFilters };
  if (Object.keys(equipmentFilters).length) queryFilters.equipment_filters = { filters: equipmentFilters };
  if (Object.keys(miscFilters).length) queryFilters.misc_filters = { filters: miscFilters };
  if (Object.keys(tradeFilters).length) queryFilters.trade_filters = { filters: tradeFilters };

  const query: Record<string, unknown> = {
    status: { option: filters.status || "online" },
    ...(isUnique && filters.name ? { name: filters.name } : {}),
    ...(filters.baseType
      ? { type: filters.baseType }
      : !isUnique && filters.name
        ? { type: filters.name }
        : {}),
    ...(statFilters.length ? { stats: [{ type: "and", filters: statFilters }] } : {}),
    filters: queryFilters
  };

  return {
    payload: {
      query,
      sort: { price: "asc" }
    },
    unresolvedMods
  };
}
