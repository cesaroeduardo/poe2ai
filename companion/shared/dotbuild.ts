import { readBuildMod } from "./build-mod-text";
import type { CompanionSlot } from "./types";

export type PobTargetModKind = "implicit" | "explicit" | "rune" | "enchant" | "other";

export type TargetSlotSpec = {
  slot: CompanionSlot;
  name: string;
  base?: string;
  keyStats: string[];
  /** Parallel to keyStats when an imported item exposes its original mod sections. */
  modKinds?: Array<PobTargetModKind | null>;
};

export type PobPassiveSpec = { title: string; version: string | null; ascendancyId?: string; nodes: number[] };
export type PobSkillSet = {
  id: string;
  title: string;
  groups: Array<{ label: string; enabled: boolean; gems: Array<{ name: string; level?: number; quality?: number; enabled: boolean }> }>;
};

export type ImportedDotBuild = {
  passiveSpecs?: PobPassiveSpec[];
  activePassiveSpec?: number;
  skillSets?: PobSkillSet[];
  activeSkillSet?: string;
  name: string;
  className: string | null;
  ascendancy: string | null;
  level: number | null;
  mainSkill: string | null;
  skills: string[];
  targetSlots: Partial<Record<CompanionSlot, TargetSlotSpec>>;
  notes: string[];
  importedAt: string;
};

function normalizeSlotName(raw: string): CompanionSlot | null {
  const s = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (s === "weapon" || s === "weapon1" || s === "mainhand") return "Weapon";
  if (s === "weapon2") return "Weapon2";
  if (s === "offhand" || s === "offhand1" || s === "shield" || s === "quiver" || s === "focus") return "Offhand";
  if (s === "offhand2") return "Offhand2";
  if (s === "helm" || s === "helmet") return "Helm";
  if (s === "body" || s === "bodyarmour" || s === "chest" || s === "armour") return "BodyArmour";
  if (s === "gloves") return "Gloves";
  if (s === "boots") return "Boots";
  if (s === "amulet") return "Amulet";
  if (s === "ring" || s === "ring1" || s === "leftring") return "Ring";
  if (s === "ring2" || s === "rightring") return "Ring2";
  if (s === "belt") return "Belt";
  if (s === "flask" || s === "lifeflask" || s === "manaflask") return "Flask";
  if (s === "charm") return "Charm";
  return null;
}

function readItemStats(value: unknown): Pick<TargetSlotSpec, "keyStats" | "modKinds"> {
  const mods = (Array.isArray(value) ? value : []).filter((entry): entry is string => typeof entry === "string")
    .map(readBuildMod).filter((mod) => mod.text).slice(0, 6);
  return { keyStats: mods.map((mod) => mod.text),
    ...(mods.some((mod) => mod.kind) ? { modKinds: mods.map((mod) => mod.kind ?? null) } : {}) };
}

export function parseDotBuildText(text: string, fallbackName = "Build Importada"): ImportedDotBuild {
  const trimmed = text.trim();
  const importedAt = new Date().toISOString();

  if (trimmed.startsWith("{")) {
    try {
      const obj = JSON.parse(trimmed) as Record<string, unknown>;
      const targetSlots: Partial<Record<CompanionSlot, TargetSlotSpec>> = {};
      const rawItems = obj.items ?? obj.gear ?? obj.equipment;

      if (Array.isArray(rawItems)) {
        for (const item of rawItems) {
          if (!item || typeof item !== "object") continue;
          const it = item as Record<string, unknown>;
          const slot = normalizeSlotName(String(it.slot ?? it.inventoryId ?? ""));
          if (!slot) continue;
          targetSlots[slot] = {
            slot,
            name: String(it.name ?? it.base ?? slot),
            base: typeof it.base === "string" ? it.base : undefined,
            ...readItemStats(it.mods)
          };
        }
      } else if (rawItems && typeof rawItems === "object") {
        for (const [k, v] of Object.entries(rawItems as Record<string, unknown>)) {
          const slot = normalizeSlotName(k);
          if (!slot || !v) continue;
          if (typeof v === "string") {
            targetSlots[slot] = { slot, name: v, keyStats: [] };
          } else if (typeof v === "object") {
            const it = v as Record<string, unknown>;
            targetSlots[slot] = {
              slot,
              name: String(it.name ?? it.base ?? slot),
              base: typeof it.base === "string" ? it.base : undefined,
              ...readItemStats(it.mods)
            };
          }
        }
      }

      const skills = Array.isArray(obj.skills)
        ? obj.skills
            .map((s) => (typeof s === "string" ? s : String((s as Record<string, unknown>)?.name ?? "")))
            .filter(Boolean)
        : [];
      const notes = Array.isArray(obj.notes)
        ? obj.notes.map(String)
        : typeof obj.notes === "string"
          ? obj.notes.split(/\r?\n/).filter(Boolean)
          : [];

      return {
        name: String(obj.name ?? obj.title ?? fallbackName),
        className: typeof obj.class === "string" ? obj.class : typeof obj.className === "string" ? obj.className : null,
        ascendancy: typeof obj.ascendancy === "string" ? obj.ascendancy : null,
        level: typeof obj.level === "number" ? obj.level : null,
        mainSkill: typeof obj.mainSkill === "string" ? obj.mainSkill : skills[0] ?? null,
        skills,
        targetSlots,
        notes: notes.slice(0, 10),
        importedAt
      };
    } catch {
      /* fallback */
    }
  }

  const nameMatch = trimmed.match(/(?:name|title|buildName)[=:]\s*"?([^"\r\n<]+)/i);
  const classMatch = trimmed.match(/class(?:Name)?[=:]\s*"?([^"\r\n<]+)/i);
  const ascMatch = trimmed.match(/ascend(?:ancy|ClassName)[=:]\s*"?([^"\r\n<]+)/i);
  const levelMatch = trimmed.match(/level[=:]\s*"?(\d{1,3})/i);
  const skillMatch = trimmed.match(/(?:mainSkill|mainSocketGroup|skill)[=:]\s*"?([^"\r\n<]+)/i);

  const targetSlots: Partial<Record<CompanionSlot, TargetSlotSpec>> = {};
  for (const line of trimmed.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9 ]{3,16})\s*:\s*(.+)$/);
    if (!m) continue;
    const slot = normalizeSlotName(m[1]);
    if (slot) targetSlots[slot] = { slot, name: m[2].trim(), keyStats: [] };
  }

  return {
    name: nameMatch?.[1]?.trim() || fallbackName,
    className: classMatch?.[1]?.trim() || null,
    ascendancy: ascMatch?.[1]?.trim() || null,
    level: levelMatch ? Number.parseInt(levelMatch[1], 10) : null,
    mainSkill: skillMatch?.[1]?.trim() || null,
    skills: skillMatch?.[1]?.trim() ? [skillMatch[1].trim()] : [],
    targetSlots,
    notes: [],
    importedAt
  };
}
