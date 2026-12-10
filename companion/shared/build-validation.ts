import type { BuildWarning, ImportedDotBuild } from "./dotbuild";
import { findPoe2Class } from "./poe2-classes";

export type GemRequirementLookup = {
  level?: number;
  str?: number;
  dex?: number;
  int?: number;
  persistent?: boolean;
};

export type BuildValidationContext = {
  /** Extra stats already summed from allocated passive nodes, if loaded. */
  treeAttributes?: { str: number; dex: number; int: number };
  /** Lookup function for gem requirements by gem name and level. */
  lookupGem?: (name: string, level: number) => GemRequirementLookup | null;
};

export type BuildSummaryMetrics = {
  passiveCount: number;
  maxPassivePoints: number;
  spiritPool: number;
  persistentSkillCount: number;
  estimatedSpiritUsed: number;
  attributes: { str: number; dex: number; int: number };
  slotCount: number;
  warnings: BuildWarning[];
};

const BASE_ATTR_BY_GROUP: Record<string, { str: number; dex: number; int: number }> = {
  Str: { str: 15, dex: 7, int: 7 },
  Dex: { str: 7, dex: 15, int: 7 },
  Int: { str: 7, dex: 7, int: 15 },
  "Str/Dex": { str: 11, dex: 11, int: 7 },
  "Str/Int": { str: 11, dex: 7, int: 11 },
  "Dex/Int": { str: 7, dex: 11, int: 11 }
};

export function maxPassivesForLevel(level: number): number {
  const clamped = Math.max(1, Math.min(100, Math.round(level)));
  return (clamped - 1) + 24;
}

export function requiredLevelForPassives(passiveCount: number): number {
  if (passiveCount <= 24) return 1;
  return Math.min(100, Math.max(1, passiveCount - 24 + 1));
}

function extractSpiritFromTargetSlots(build: ImportedDotBuild): number {
  let bonus = 0;
  for (const slot of Object.values(build.targetSlots)) {
    if (!slot) continue;
    for (const stat of slot.keyStats) {
      const m = stat.match(/\+(\d+)\s+to\s+(?:maximum\s+)?spirit/i) ?? stat.match(/\+(\d+)\s+(?:de\s+)?esp[ií]rito/i);
      if (m) bonus += Number.parseInt(m[1], 10) || 0;
    }
  }
  return bonus;
}

function extractAttributesFromTargetSlots(build: ImportedDotBuild): { str: number; dex: number; int: number } {
  let str = 0;
  let dex = 0;
  let int = 0;
  for (const slot of Object.values(build.targetSlots)) {
    if (!slot) continue;
    for (const stat of slot.keyStats) {
      const all = stat.match(/\+(\d+)\s+to\s+all\s+attributes/i);
      if (all) {
        const v = Number.parseInt(all[1], 10) || 0;
        str += v;
        dex += v;
        int += v;
        continue;
      }
      const mStr = stat.match(/\+(\d+)\s+to\s+strength/i);
      if (mStr) str += Number.parseInt(mStr[1], 10) || 0;
      const mDex = stat.match(/\+(\d+)\s+to\s+dexterity/i);
      if (mDex) dex += Number.parseInt(mDex[1], 10) || 0;
      const mInt = stat.match(/\+(\d+)\s+to\s+intelligence/i);
      if (mInt) int += Number.parseInt(mInt[1], 10) || 0;
    }
  }
  return { str, dex, int };
}

export function analyzeBuild(build: ImportedDotBuild, ctx: BuildValidationContext = {}): BuildSummaryMetrics {
  const warnings: BuildWarning[] = [];
  const level = Math.max(1, Math.min(100, build.level ?? 1));
  const activeSpecIndex = build.activePassiveSpec ?? 0;
  const activeSpec = build.passiveSpecs?.[activeSpecIndex] ?? build.passiveSpecs?.[0];
  const passiveCount = activeSpec?.nodes.length ?? 0;
  const maxPassivePoints = maxPassivesForLevel(level);

  const classInfo = findPoe2Class(build.className ?? build.ascendancy ?? undefined);
  const baseAttr = BASE_ATTR_BY_GROUP[classInfo?.attr ?? "Dex"] ?? { str: 7, dex: 7, int: 7 };
  const gearAttr = extractAttributesFromTargetSlots(build);
  const treeAttr = ctx.treeAttributes ?? { str: 0, dex: 0, int: 0 };
  const attributes = {
    str: baseAttr.str + gearAttr.str + treeAttr.str,
    dex: baseAttr.dex + gearAttr.dex + treeAttr.dex,
    int: baseAttr.int + gearAttr.int + treeAttr.int
  };

  if (passiveCount > maxPassivePoints) {
    warnings.push({
      id: "passives-over-level",
      severity: "warn",
      section: "passives",
      message: `${passiveCount} pontos alocados excedem o máximo de ${maxPassivePoints} para o nível ${level}.`
    });
  }

  const spiritPool = 100 + extractSpiritFromTargetSlots(build);
  let persistentSkillCount = 0;
  let estimatedSpiritUsed = 0;

  const activeSet = build.skillSets?.find((s) => s.id === build.activeSkillSet) ?? build.skillSets?.[0];
  if (activeSet) {
    for (const group of activeSet.groups) {
      if (!group.enabled) continue;
      for (const gem of group.gems) {
        if (!gem.enabled || !gem.name.trim()) continue;
        const req = ctx.lookupGem?.(gem.name, gem.level ?? 1);
        if (!req) continue;
        if (req.persistent) {
          persistentSkillCount += 1;
          estimatedSpiritUsed += 30;
        }
        if (req.level && req.level > level) {
          warnings.push({
            id: `gem-lvl-${gem.name}`,
            severity: "warn",
            section: "skills",
            message: `${gem.name} (Nv ${gem.level ?? 1}) exige personagem nível ${req.level} (atual: ${level}).`
          });
        }
        if (req.str && req.str > attributes.str) {
          warnings.push({
            id: `gem-str-${gem.name}`,
            severity: "warn",
            section: "skills",
            message: `${gem.name} exige ${req.str} Força (estimado: ${attributes.str}).`
          });
        }
        if (req.dex && req.dex > attributes.dex) {
          warnings.push({
            id: `gem-dex-${gem.name}`,
            severity: "warn",
            section: "skills",
            message: `${gem.name} exige ${req.dex} Destreza (estimado: ${attributes.dex}).`
          });
        }
        if (req.int && req.int > attributes.int) {
          warnings.push({
            id: `gem-int-${gem.name}`,
            severity: "warn",
            section: "skills",
            message: `${gem.name} exige ${req.int} Inteligência (estimado: ${attributes.int}).`
          });
        }
      }
    }
  }

  if (estimatedSpiritUsed > spiritPool) {
    warnings.push({
      id: "spirit-over-pool",
      severity: "warn",
      section: "skills",
      message: `Reserva estimada de Espírito (~${estimatedSpiritUsed}) acima do total disponível (${spiritPool}).`
    });
  }

  const slotCount = Object.values(build.targetSlots).filter(Boolean).length;
  if (!build.className) {
    warnings.push({
      id: "missing-class",
      severity: "info",
      section: "character",
      message: "Selecione uma classe para habilitar o início da árvore de passivas."
    });
  }

  return {
    passiveCount,
    maxPassivePoints,
    spiritPool,
    persistentSkillCount,
    estimatedSpiritUsed,
    attributes,
    slotCount,
    warnings
  };
}
