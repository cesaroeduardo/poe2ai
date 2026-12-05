import { inflateSync } from "node:zlib";

export type TargetSlotSpec = {
  slot: string;
  name: string;
  base?: string;
  keyStats: string[];
};

export type ParsedDotBuild = {
  name: string;
  className: string | null;
  ascendancy: string | null;
  level: number | null;
  mainSkill: string | null;
  skills: string[];
  targetSlots: Record<string, TargetSlotSpec>;
  notes: string[];
  sourceFormat: "json" | "text" | "encoded";
};

function normalizeSlotName(raw: string): string | null {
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

function tryDecodePayload(raw: string): { text: string; encoded: boolean } {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("{") || trimmed.startsWith("<") || trimmed.includes("\n")) {
    return { text: trimmed, encoded: false };
  }
  if (/^[A-Za-z0-9+/_=-]{40,}$/.test(trimmed)) {
    try {
      const normalized = trimmed.replace(/-/g, "+").replace(/_/g, "/");
      const buf = Buffer.from(normalized, "base64");
      const inflated = inflateSync(buf).toString("utf8");
      if (inflated.trim()) return { text: inflated, encoded: true };
    } catch {
      /* not zlib base64 */
    }
  }
  return { text: trimmed, encoded: false };
}

export function parseDotBuildContent(rawContent: string, fallbackName = "Imported Build"): ParsedDotBuild {
  const { text, encoded } = tryDecodePayload(rawContent);

  // 1. Try JSON (.build JSON format)
  if (text.startsWith("{")) {
    try {
      const obj = JSON.parse(text) as Record<string, unknown>;
      const targetSlots: Record<string, TargetSlotSpec> = {};
      const rawItems = obj.items ?? obj.gear ?? obj.equipment;

      if (Array.isArray(rawItems)) {
        for (const item of rawItems) {
          if (!item || typeof item !== "object") continue;
          const it = item as Record<string, unknown>;
          const slot = normalizeSlotName(String(it.slot ?? it.inventoryId ?? ""));
          if (!slot) continue;
          const mods = Array.isArray(it.mods)
            ? it.mods.map(String)
            : Array.isArray(it.explicitMods)
              ? it.explicitMods.map(String)
              : [];
          targetSlots[slot] = {
            slot,
            name: String(it.name ?? it.base ?? it.typeLine ?? slot),
            base: typeof it.base === "string" ? it.base : typeof it.baseType === "string" ? it.baseType : undefined,
            keyStats: mods.slice(0, 6)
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
            const mods = Array.isArray(it.mods) ? it.mods.map(String) : [];
            targetSlots[slot] = {
              slot,
              name: String(it.name ?? it.base ?? slot),
              base: typeof it.base === "string" ? it.base : undefined,
              keyStats: mods.slice(0, 6)
            };
          }
        }
      }

      const skills = Array.isArray(obj.skills)
        ? obj.skills.map((s) => (typeof s === "string" ? s : String((s as Record<string, unknown>)?.name ?? ""))).filter(Boolean)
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
        notes: notes.slice(0, 12),
        sourceFormat: encoded ? "encoded" : "json"
      };
    } catch {
      /* fallback to text parser */
    }
  }

  // 2. Structured text / XML / key:value (.build / PoB XML)
  const nameMatch = text.match(/(?:name|title|buildName)[=:]\s*"?([^"\r\n<]+)/i);
  const classMatch = text.match(/class(?:Name)?[=:]\s*"?([^"\r\n<]+)/i);
  const ascMatch = text.match(/ascend(?:ancy|ClassName)[=:]\s*"?([^"\r\n<]+)/i);
  const levelMatch = text.match(/level[=:]\s*"?(\d{1,3})/i);
  const skillMatch = text.match(/(?:mainSkill|mainSocketGroup|skill)[=:]\s*"?([^"\r\n<]+)/i);

  const targetSlots: Record<string, TargetSlotSpec> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9 ]{3,16})\s*:\s*(.+)$/);
    if (!m) continue;
    const slot = normalizeSlotName(m[1]);
    if (slot) {
      targetSlots[slot] = { slot, name: m[2].trim(), keyStats: [] };
    }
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
    sourceFormat: encoded ? "encoded" : "text"
  };
}
