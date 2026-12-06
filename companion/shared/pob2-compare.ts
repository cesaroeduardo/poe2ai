import { readBuildMod } from "./build-mod-text";
import type { ImportedDotBuild, TargetSlotSpec } from "./dotbuild";
import type { CompanionCopiedItem, CompanionEquippedGear, CompanionSlot } from "./types";

export const SLOT_LABELS_PT: Record<CompanionSlot, string> = {
  Weapon: "Arma",
  Offhand: "Mão Secundária",
  Weapon2: "Arma II",
  Offhand2: "Secundária II",
  Helm: "Elmo",
  BodyArmour: "Peitoral",
  Gloves: "Luvas",
  Boots: "Botas",
  Amulet: "Amuleto",
  Ring: "Anel 1",
  Ring2: "Anel 2",
  Belt: "Cinto",
  Flask: "Frasco 1",
  Flask2: "Frasco 2",
  Charm: "Talismã 1",
  Charm2: "Talismã 2",
  Charm3: "Talismã 3"
};

/**
 * Automatically identifies the best matching CompanionSlot for a copied PoE2 item
 * (supports both English and Portuguese item classes & base types).
 */
export function detectSlotForItem(
  item: Pick<CompanionCopiedItem, "itemClass" | "base" | "name">,
  equippedGear?: Partial<Record<CompanionSlot, CompanionEquippedGear>>
): CompanionSlot | null {
  const haystack = `${item.itemClass || ""} ${item.base || ""} ${item.name || ""}`.toLowerCase();

  if (/\b(helmet|helm|elmo|capacete|capuz|coroa|tiara|circlet)\b/.test(haystack)) return "Helm";
  if (/\b(body armour|body armor|peitoral|armadura corporal|robe|vest|coat|jacket|plate|brigandine|garb)\b/.test(haystack)) {
    return "BodyArmour";
  }
  if (/\b(gloves|luvas|gauntlets|mitts|wraps|bracers)\b/.test(haystack)) return "Gloves";
  if (/\b(boots|botas|greaves|sandals|slippers|shoes)\b/.test(haystack)) return "Boots";
  if (/\b(amulet|amuleto|talisman)\b/.test(haystack)) return "Amulet";
  if (/\b(belt|cinto|sash)\b/.test(haystack)) return "Belt";

  if (/\b(ring|anel)\b/.test(haystack)) {
    if (equippedGear?.Ring && !equippedGear?.Ring2) return "Ring2";
    return "Ring";
  }

  if (/\b(charm|talism[ãa])\b/.test(haystack)) {
    if (equippedGear?.Charm && !equippedGear?.Charm2) return "Charm2";
    if (equippedGear?.Charm && equippedGear?.Charm2 && !equippedGear?.Charm3) return "Charm3";
    return "Charm";
  }

  if (/\b(flask|frasco)\b/.test(haystack)) {
    if (equippedGear?.Flask && !equippedGear?.Flask2) return "Flask2";
    return "Flask";
  }

  if (/\b(shield|buckler|focus|quiver|escudo|foco|aljava)\b/.test(haystack)) return "Offhand";

  if (
    /\b(bow|crossbow|sword|axe|mace|hammer|quarterstaff|staff|wand|sceptre|spear|flail|dagger|claw|arco|besta|espada|machado|ma[çc]a|cajado|varinha|cetro|lan[çc]a|adaga|garra)\b/.test(
      haystack
    )
  ) {
    return "Weapon";
  }

  return null;
}

type StatKey =
  | "life"
  | "es"
  | "eleRes"
  | "chaosRes"
  | "moveSpeed"
  | "spirit"
  | "skillLevel"
  | "attackCastSpeed"
  | "crit"
  | "damage"
  | "rarity"
  | "attributes";

const STAT_META: Record<StatKey, { label: string; unit: string; weight: number }> = {
  life: { label: "Vida Máxima", unit: "", weight: 1.4 },
  es: { label: "Escudo de Energia", unit: "", weight: 1.1 },
  eleRes: { label: "Res. Elemental Total", unit: "%", weight: 1.3 },
  chaosRes: { label: "Res. a Caos", unit: "%", weight: 1.6 },
  moveSpeed: { label: "Vel. de Movimento", unit: "%", weight: 2.2 },
  spirit: { label: "Espírito (Spirit)", unit: "", weight: 2.0 },
  skillLevel: { label: "+Nível de Skills", unit: "", weight: 25 },
  attackCastSpeed: { label: "Vel. Ataque/Conj.", unit: "%", weight: 1.5 },
  crit: { label: "Crítico", unit: "%", weight: 1.2 },
  damage: { label: "Dano (%)", unit: "%", weight: 0.7 },
  rarity: { label: "Raridade", unit: "%", weight: 0.9 },
  attributes: { label: "Atributos", unit: "", weight: 0.5 }
};

function firstNumber(line: string): number {
  const m = line.match(/([+-]?\d+(?:\.\d+)?)/);
  return m ? Math.abs(Number.parseFloat(m[1])) : 0;
}

export function extractStatSummary(lines: string[]): Record<StatKey, number> {
  const out: Record<StatKey, number> = {
    life: 0,
    es: 0,
    eleRes: 0,
    chaosRes: 0,
    moveSpeed: 0,
    spirit: 0,
    skillLevel: 0,
    attackCastSpeed: 0,
    crit: 0,
    damage: 0,
    rarity: 0,
    attributes: 0
  };

  for (const raw of lines) {
    const l = raw.toLowerCase();
    const val = firstNumber(raw);
    if (!val) continue;

    if (/maximum life|vida m[áa]xima/.test(l) && !/%/.test(l)) {
      out.life += val;
    } else if (/maximum energy shield|escudo de energia m[áa]ximo/.test(l)) {
      out.es += val;
    } else if (/all elemental resistances|todas as resist[êe]ncias elementais/.test(l)) {
      out.eleRes += val * 3;
    } else if (/(fire|cold|lightning) resistance|resist[êe]ncia a (fogo|gelo|frio|raio)/.test(l)) {
      out.eleRes += val;
    } else if (/chaos resistance|resist[êe]ncia a caos/.test(l)) {
      out.chaosRes += val;
    } else if (/movement speed|velocidade de movimento/.test(l)) {
      out.moveSpeed += val;
    } else if (/to spirit|de esp[íi]rito/.test(l)) {
      out.spirit += val;
    } else if (/level of all .* skills|n[íi]vel de todas as habilidades/.test(l)) {
      out.skillLevel += val;
    } else if (/(attack|cast) speed|velocidade de (ataque|conjura)/.test(l)) {
      out.attackCastSpeed += val;
    } else if (/critical (hit chance|damage bonus)|cr[íi]tic/.test(l)) {
      out.crit += val;
    } else if (/increased .*(physical|spell|elemental|fire|cold|lightning|chaos|minion) damage|dano .* aumentado/.test(l)) {
      out.damage += val;
    } else if (/rarity of items found|raridade de itens/.test(l)) {
      out.rarity += val;
    } else if (/to (strength|dexterity|intelligence|all attributes)|de (for[çc]a|destreza|intelig[êe]ncia|todos os atributos)/.test(l)) {
      out.attributes += /all attributes|todos os atributos/.test(l) ? val * 3 : val;
    }
  }
  return out;
}

export type StatDelta = {
  key: StatKey;
  label: string;
  unit: string;
  candidate: number;
  current: number;
  delta: number;
};

export type PobTargetStatCheck = {
  text: string;
  matched: boolean;
};

export type ItemComparisonResult = {
  detectedSlot: CompanionSlot | null;
  verdict: "upgrade" | "sidegrade" | "downgrade" | "new";
  verdictLabel: string;
  scoreDelta: number;
  deltas: StatDelta[];
  equippedName: string | null;
  pobTarget: {
    buildName: string;
    targetName: string;
    matchPercent: number;
    checks: PobTargetStatCheck[];
  } | null;
};

export function compareItemForUpgrade(
  candidate: CompanionCopiedItem,
  equippedGear: Partial<Record<CompanionSlot, CompanionEquippedGear>>,
  importedBuild: ImportedDotBuild | null,
  forcedSlot?: CompanionSlot | null
): ItemComparisonResult {
  const detectedSlot = forcedSlot ?? detectSlotForItem(candidate, equippedGear);
  const equipped = detectedSlot ? equippedGear[detectedSlot] ?? null : null;
  const targetSpec: TargetSlotSpec | null =
    detectedSlot && importedBuild?.targetSlots ? importedBuild.targetSlots[detectedSlot] ?? null : null;

  const candLines = candidate.modDetails.map((m) => m.text);
  const candStats = extractStatSummary(candLines);

  const deltas: StatDelta[] = [];
  let scoreDelta = 0;

  if (equipped) {
    const eqStats = extractStatSummary(equipped.modDetails.map((m) => m.text));
    (Object.keys(STAT_META) as StatKey[]).forEach((k) => {
      const c = candStats[k];
      const e = eqStats[k];
      if (c === 0 && e === 0) return;
      const d = Math.round((c - e) * 10) / 10;
      if (d !== 0) {
        deltas.push({
          key: k,
          label: STAT_META[k].label,
          unit: STAT_META[k].unit,
          candidate: c,
          current: e,
          delta: d
        });
        scoreDelta += d * STAT_META[k].weight;
      }
    });
    deltas.sort((a, b) => Math.abs(b.delta * STAT_META[b.key].weight) - Math.abs(a.delta * STAT_META[a.key].weight));
  }

  let pobTarget: ItemComparisonResult["pobTarget"] = null;
  if (importedBuild && targetSpec) {
    const targetLines = targetSpec.keyStats.map((raw) => readBuildMod(raw).text).filter(Boolean);
    const targetStats = extractStatSummary(targetLines);
    const checks: PobTargetStatCheck[] = targetLines.slice(0, 6).map((line) => {
      const single = extractStatSummary([line]);
      const matchedKey = (Object.keys(single) as StatKey[]).find((k) => single[k] > 0);
      const matched = matchedKey
        ? candStats[matchedKey] > 0
        : candLines.some((cl) => cl.toLowerCase().includes(line.toLowerCase().slice(0, 14)));
      return { text: line, matched };
    });

    // If PoB target had no mod lines but matched exact unique name
    const nameMatch =
      Boolean(targetSpec.name) &&
      (candidate.name || "").toLowerCase() === targetSpec.name.toLowerCase();

    const matchedCount = checks.filter((c) => c.matched).length;
    const matchPercent =
      checks.length > 0
        ? Math.round((matchedCount / checks.length) * 100)
        : nameMatch
          ? 100
          : Object.values(targetStats).some((v) => v > 0)
            ? 0
            : 50;

    pobTarget = {
      buildName: importedBuild.name,
      targetName: targetSpec.name,
      matchPercent,
      checks
    };
  }

  let verdict: ItemComparisonResult["verdict"] = "new";
  let verdictLabel = "Slot vazio (Novo item)";
  if (equipped) {
    if (scoreDelta >= 15) {
      verdict = "upgrade";
      verdictLabel = "Upgrade provável";
    } else if (scoreDelta <= -15) {
      verdict = "downgrade";
      verdictLabel = "Inferior ao equipado";
    } else {
      verdict = "sidegrade";
      verdictLabel = "Lateral / Troca de stats";
    }
  } else if (pobTarget) {
    if (pobTarget.matchPercent >= 65) {
      verdict = "upgrade";
      verdictLabel = `Combina ${pobTarget.matchPercent}% com a build`;
    } else {
      verdict = "sidegrade";
      verdictLabel = `Match ${pobTarget.matchPercent}% com a build`;
    }
  }

  return {
    detectedSlot,
    verdict,
    verdictLabel,
    scoreDelta: Math.round(scoreDelta),
    deltas: deltas.slice(0, 6),
    equippedName: equipped ? equipped.name || equipped.base : null,
    pobTarget
  };
}
