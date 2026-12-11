import { readBuildMod } from "./build-mod-text";
import type { CompanionSlot } from "./types";
import { DEFAULT_TREE_VERSION } from "./passive-tree-source";
import { sanitizeCampaignSelection, type CampaignSelection } from "./campaign-bonuses-layout";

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
  groups: Array<{
    label: string;
    enabled: boolean;
    mainActiveSkill?: boolean;
    weaponSet?: "all" | "set1" | "set2";
    gems: Array<{ name: string; level?: number; quality?: number; enabled: boolean }>;
  }>;
};

export type BuildWeaponSetNodes = {
  set1: number[];
  set2: number[];
};

export type BuildWarning = {
  id: string;
  severity: "warn" | "info";
  section: "character" | "passives" | "skills" | "equipment";
  message: string;
};

export type SavedBuildSummary = {
  id: string;
  name: string;
  className: string | null;
  ascendancy: string | null;
  level: number | null;
  mainSkill: string | null;
  source: "imported" | "created";
  slotCount: number;
  passiveCount: number;
  createdAt: string;
  updatedAt: string;
};

export type ImportedDotBuild = {
  id?: string;
  /** Provisional campaign bonuses on the ascendancy ring: bonus id -> chosen option index. */
  campaignBonuses?: CampaignSelection;
  source?: "imported" | "created";
  updatedAt?: string;
  treeVersion?: string;
  levelFromPassives?: boolean;
  weaponSetSpecs?: Record<number, BuildWeaponSetNodes>;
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

export type CreateBuildOptions = {
  name?: string;
  className: string;
  ascendancy?: string | null;
  level?: number;
  levelFromPassives?: boolean;
  treeVersion?: string;
  targetSlots?: Partial<Record<CompanionSlot, TargetSlotSpec>>;
  notes?: string[];
};

function makeBuildId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `build-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createEmptyBuild(options: CreateBuildOptions): ImportedDotBuild {
  const now = new Date().toISOString();
  const className = options.className.trim() || "Ranger";
  const ascendancy = options.ascendancy?.trim() || null;
  const treeVersion = options.treeVersion?.trim() || DEFAULT_TREE_VERSION;
  const defaultName = options.name?.trim() || `Nova build — ${ascendancy ?? className}`;
  const level = Math.max(1, Math.min(100, Math.round(options.level ?? 1)));

  return {
    id: makeBuildId(),
    source: "created",
    name: defaultName,
    className,
    ascendancy,
    level,
    levelFromPassives: options.levelFromPassives ?? true,
    treeVersion,
    mainSkill: null,
    skills: [],
    passiveSpecs: [
      {
        title: "Principal",
        version: treeVersion,
        ...(ascendancy ? { ascendancyId: ascendancy } : {}),
        nodes: []
      }
    ],
    activePassiveSpec: 0,
    weaponSetSpecs: { 0: { set1: [], set2: [] } },
    skillSets: [
      {
        id: "1",
        title: "Principal",
        groups: []
      }
    ],
    activeSkillSet: "1",
    targetSlots: options.targetSlots ? { ...options.targetSlots } : {},
    notes: options.notes ? [...options.notes] : [],
    importedAt: now,
    updatedAt: now
  };
}

export function deriveBuildSkillsSummary(build: ImportedDotBuild): { mainSkill: string | null; skills: string[] } {
  const sets = build.skillSets ?? [];
  if (!sets.length) {
    return { mainSkill: build.mainSkill, skills: build.skills };
  }
  const activeSet = sets.find((s) => s.id === build.activeSkillSet) ?? sets[0];
  const activeGroups = activeSet?.groups.filter((g) => g.enabled) ?? [];
  const mainGroup = activeGroups.find((g) => g.mainActiveSkill) ?? activeGroups[0];
  const mainGem = mainGroup?.gems.find((g) => g.enabled)?.name ?? null;
  const seen = new Set<string>();
  const skills: string[] = [];
  for (const group of activeGroups) {
    for (const gem of group.gems) {
      if (!gem.enabled || !gem.name.trim()) continue;
      if (!seen.has(gem.name)) {
        seen.add(gem.name);
        skills.push(gem.name);
      }
    }
  }
  return { mainSkill: mainGem ?? build.mainSkill, skills };
}

export function exportBuildToJson(build: ImportedDotBuild): string {
  const summary = deriveBuildSkillsSummary(build);
  const payload = {
    format: "luminarch-poe2-build",
    version: 1,
    id: build.id,
    source: build.source ?? "created",
    name: build.name,
    className: build.className,
    ascendancy: build.ascendancy,
    level: build.level,
    levelFromPassives: build.levelFromPassives,
    treeVersion: build.treeVersion,
    mainSkill: summary.mainSkill,
    skills: summary.skills,
    passiveSpecs: build.passiveSpecs ?? [],
    activePassiveSpec: build.activePassiveSpec ?? 0,
    weaponSetSpecs: build.weaponSetSpecs,
    ...(build.campaignBonuses && Object.keys(build.campaignBonuses).length ? { campaignBonuses: build.campaignBonuses } : {}),
    skillSets: build.skillSets ?? [],
    activeSkillSet: build.activeSkillSet,
    items: Object.values(build.targetSlots)
      .filter((slot): slot is TargetSlotSpec => Boolean(slot))
      .map((slot) => ({
        slot: slot.slot,
        name: slot.name,
        base: slot.base,
        mods: slot.keyStats,
        modKinds: slot.modKinds
      })),
    notes: build.notes,
    updatedAt: build.updatedAt ?? new Date().toISOString()
  };
  return JSON.stringify(payload, null, 2);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function exportBuildToPobXml(build: ImportedDotBuild): string {
  const summary = deriveBuildSkillsSummary(build);
  const specs = build.passiveSpecs?.length
    ? build.passiveSpecs
    : [{ title: "Principal", version: build.treeVersion ?? DEFAULT_TREE_VERSION, nodes: [] }];
  const activeSpec = (build.activePassiveSpec ?? 0) + 1;

  const specsXml = specs
    .map((spec) => {
      const attrs = [
        `title="${escapeXml(spec.title || "Principal")}"`,
        `treeVersion="${escapeXml(spec.version || build.treeVersion || DEFAULT_TREE_VERSION)}"`,
        ...(spec.ascendancyId ? [`ascendClassName="${escapeXml(spec.ascendancyId)}"`] : []),
        `nodes="${spec.nodes.join(",")}"`
      ].join(" ");
      return `    <Spec ${attrs}/>`;
    })
    .join("\n");

  const skillSets = build.skillSets?.length ? build.skillSets : [{ id: "1", title: "Principal", groups: [] }];
  const activeSkillSet = build.activeSkillSet ?? skillSets[0]?.id ?? "1";
  const skillSetsXml = skillSets
    .map((set) => {
      const groupsXml = set.groups
        .map((group) => {
          const gemsXml = group.gems
            .map((gem) => {
              const attrs = [
                `nameSpec="${escapeXml(gem.name)}"`,
                `level="${gem.level ?? 1}"`,
                `quality="${gem.quality ?? 0}"`,
                `enabled="${gem.enabled ? "true" : "false"}"`
              ].join(" ");
              return `        <Gem ${attrs}/>`;
            })
            .join("\n");
          return `      <Skill label="${escapeXml(group.label || "")}" enabled="${group.enabled ? "true" : "false"}">\n${gemsXml}\n      </Skill>`;
        })
        .join("\n");
      return `    <SkillSet id="${escapeXml(set.id)}" title="${escapeXml(set.title || "Principal")}">\n${groupsXml}\n    </SkillSet>`;
    })
    .join("\n");

  const slots = Object.values(build.targetSlots).filter((slot): slot is TargetSlotSpec => Boolean(slot));
  const itemsXml = slots
    .map((slot, index) => {
      const id = index + 1;
      const lines = [
        "Rarity: RARE",
        slot.name || slot.base || slot.slot,
        ...(slot.base && slot.base !== slot.name ? [slot.base] : []),
        ...slot.keyStats
      ];
      return `    <Item id="${id}">\n${escapeXml(lines.join("\n"))}\n    </Item>`;
    })
    .join("\n");
  const slotBindingsXml = slots
    .map((slot, index) => `      <Slot name="${escapeXml(slot.slot)}" itemId="${index + 1}"/>`)
    .join("\n");

  const notesText = build.notes.join("\n");
  const buildAttrs = [
    `level="${build.level ?? 1}"`,
    ...(build.className ? [`className="${escapeXml(build.className)}"`] : []),
    ...(build.ascendancy ? [`ascendClassName="${escapeXml(build.ascendancy)}"`] : []),
    ...(summary.mainSkill ? [`mainSocketGroup="1"`] : [])
  ].join(" ");

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<PathOfBuilding2>`,
    `  <Build ${buildAttrs}/>`,
    `  <Tree activeSpec="${activeSpec}">`,
    specsXml,
    `  </Tree>`,
    `  <Skills activeSkillSet="${escapeXml(activeSkillSet)}">`,
    skillSetsXml,
    `  </Skills>`,
    `  <Items activeItemSet="1">`,
    itemsXml,
    `    <ItemSet id="1">`,
    slotBindingsXml,
    `    </ItemSet>`,
    `  </Items>`,
    `  <Notes>${escapeXml(notesText)}</Notes>`,
    `</PathOfBuilding2>`
  ].join("\n");
}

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
          const explicitKinds = Array.isArray(it.modKinds)
            ? (it.modKinds as Array<PobTargetModKind | null>)
            : undefined;
          const stats = readItemStats(it.mods);
          targetSlots[slot] = {
            slot,
            name: String(it.name ?? it.base ?? slot),
            base: typeof it.base === "string" ? it.base : undefined,
            ...stats,
            ...(explicitKinds && explicitKinds.length === stats.keyStats.length ? { modKinds: explicitKinds } : {})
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

      const passiveSpecs = Array.isArray(obj.passiveSpecs)
        ? (obj.passiveSpecs as PobPassiveSpec[]).filter((spec) => spec && Array.isArray(spec.nodes))
        : undefined;
      const skillSets = Array.isArray(obj.skillSets)
        ? (obj.skillSets as PobSkillSet[]).filter((set) => set && Array.isArray(set.groups))
        : undefined;
      const campaignBonuses = sanitizeCampaignSelection(obj.campaignBonuses);
      const weaponSetSpecs = obj.weaponSetSpecs && typeof obj.weaponSetSpecs === "object"
        ? (obj.weaponSetSpecs as Record<number, BuildWeaponSetNodes>)
        : undefined;

      return {
        ...(typeof obj.id === "string" ? { id: obj.id } : {}),
        source: obj.source === "created" ? "created" : "imported",
        ...(typeof obj.updatedAt === "string" ? { updatedAt: obj.updatedAt } : {}),
        ...(typeof obj.treeVersion === "string" ? { treeVersion: obj.treeVersion } : {}),
        ...(typeof obj.levelFromPassives === "boolean" ? { levelFromPassives: obj.levelFromPassives } : {}),
        ...(passiveSpecs ? { passiveSpecs } : {}),
        ...(typeof obj.activePassiveSpec === "number" ? { activePassiveSpec: obj.activePassiveSpec } : {}),
        ...(weaponSetSpecs ? { weaponSetSpecs } : {}),
        ...(campaignBonuses ? { campaignBonuses } : {}),
        ...(skillSets ? { skillSets } : {}),
        ...(typeof obj.activeSkillSet === "string" ? { activeSkillSet: obj.activeSkillSet } : {}),
        name: String(obj.name ?? obj.title ?? fallbackName),
        className: typeof obj.class === "string" ? obj.class : typeof obj.className === "string" ? obj.className : null,
        ascendancy: typeof obj.ascendancy === "string" ? obj.ascendancy : null,
        level: typeof obj.level === "number" ? obj.level : null,
        mainSkill: typeof obj.mainSkill === "string" ? obj.mainSkill : skills[0] ?? null,
        skills,
        targetSlots,
        notes: notes.slice(0, 100),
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
