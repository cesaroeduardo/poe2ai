import namesPt from "../vendor/guia/names-pt.json";
import { buildDicts, isPtItemText, statKey, translateItemText, type PtDicts, type StatMap } from "../vendor/guia/item-lang";
import { parseItem, type ItemMod, type ModPart, type ParsedItem } from "../vendor/guia/item-parser";
import type { CompanionCopiedItem, CompanionModDetail, CompanionSlot } from "./types";

const FRAME_TYPE_BY_RARITY: Record<string, number> = {
  Normal: 0,
  Magic: 1,
  Rare: 2,
  Unique: 3,
  Gem: 4,
  Currency: 5
};

const BUILTIN_PT_STATS: [string, string][] = [
  ["+# de Vida máxima", "+# to maximum Life"],
  ["+# à Vida máxima", "+# to maximum Life"],
  ["+# de Mana máxima", "+# to maximum Mana"],
  ["+# à Mana máxima", "+# to maximum Mana"],
  ["+# de Escudo de Energia máximo", "+# to maximum Energy Shield"],
  ["+# de Espírito", "+# to Spirit"],
  ["+#% de Resistência a Fogo", "+#% to Fire Resistance"],
  ["+#% à Resistência a Fogo", "+#% to Fire Resistance"],
  ["+#% de Resistência a Frio", "+#% to Cold Resistance"],
  ["+#% à Resistência a Frio", "+#% to Cold Resistance"],
  ["+#% de Resistência a Raio", "+#% to Lightning Resistance"],
  ["+#% à Resistência a Raio", "+#% to Lightning Resistance"],
  ["+#% de Resistência a Caos", "+#% to Chaos Resistance"],
  ["+#% à Resistência a Caos", "+#% to Chaos Resistance"],
  ["+#% de todas as Resistências Elementais", "+#% to all Elemental Resistances"],
  ["+#% a todas as Resistências Elementais", "+#% to all Elemental Resistances"],
  ["+# de Força", "+# to Strength"],
  ["+# de Destreza", "+# to Dexterity"],
  ["+# de Inteligência", "+# to Intelligence"],
  ["+# de todos os Atributos", "+# to all Attributes"],
  ["#% de aumento na Velocidade de Movimento", "#% increased Movement Speed"],
  ["#% de aumento da Velocidade de Movimento", "#% increased Movement Speed"],
  ["#% de aumento na Velocidade de Ataque", "#% increased Attack Speed"],
  ["#% de aumento na Velocidade de Conjuração", "#% increased Cast Speed"],
  ["#% de aumento no Dano Físico", "#% increased Physical Damage"],
  ["#% de aumento no Dano Mágico", "#% increased Spell Damage"],
  ["#% de aumento no Dano Elemental", "#% increased Elemental Damage"],
  ["#% de aumento na Armadura", "#% increased Armour"],
  ["#% de aumento na Evasão", "#% increased Evasion Rating"],
  ["#% de aumento no Escudo de Energia", "#% increased Energy Shield"],
  ["#% de aumento na Raridade de Itens encontrados", "#% increased Rarity of Items found"],
  ["+# ao Nível de todas as Habilidades de Magia", "+# to Level of all Spell Skills"],
  ["+# ao Nível de todas as Habilidades de Projétil", "+# to Level of all Projectile Skills"],
  ["+# ao Nível de todas as Habilidades Corpo a Corpo", "+# to Level of all Melee Skills"],
  ["+# ao Nível de todas as Habilidades de Lacaio", "+# to Level of all Minion Skills"]
];

let cachedDicts: PtDicts | null = null;

function getPtDicts(): PtDicts {
  if (!cachedDicts) {
    const statMap: StatMap = new Map();
    for (const [pt, en] of BUILTIN_PT_STATS) {
      const k = statKey(pt);
      const list = statMap.get(k) ?? [];
      list.push({ pt, en });
      statMap.set(k, list);
    }
    const rawNames = namesPt as {
      classes?: Record<string, string>;
      bases?: Record<string, string>;
      uniques?: Record<string, string>;
      items?: Record<string, string>;
    };
    cachedDicts = buildDicts(rawNames, statMap);
  }
  return cachedDicts;
}

export function looksLikeItem(text: string): boolean {
  return (
    (/^Item Class: /m.test(text) && /^Rarity: /m.test(text)) ||
    (/^Classe do Item: /m.test(text) && /^Raridade: /m.test(text))
  );
}

function renderPartLine(parts: ModPart[]): string {
  return parts
    .map((p) => p.text ?? p.shown ?? (p.value !== undefined ? String(p.value) : ""))
    .join("")
    .trim();
}

function renderMod(mod: ItemMod): string {
  return mod.lines.map(renderPartLine).filter(Boolean).join(" / ");
}

export function toGggItem(
  parsed: ParsedItem,
  options?: { id?: string; slot?: CompanionSlot }
): { gggItem: Record<string, unknown>; modDetails: CompanionModDetail[] } {
  const isNamed = parsed.rarity === "Rare" || parsed.rarity === "Unique";
  const name = isNamed ? parsed.name : "";
  const typeLine = isNamed ? parsed.base || parsed.name : parsed.name;
  const baseType = parsed.base || parsed.name;

  const requirements: Array<{ name: string; values: [string, number][] }> = [];
  if (typeof parsed.levelReq === "number") {
    requirements.push({ name: "Level", values: [[String(parsed.levelReq), 0]] });
  }
  for (const attr of parsed.attrs) {
    requirements.push({ name: attr.label, values: [[attr.value, 0]] });
  }

  const properties: Array<{ name: string; values: [string, number][] }> = [];
  if (typeof parsed.quality === "number") {
    properties.push({ name: "Quality", values: [[`+${parsed.quality}%`, 1]] });
  }
  for (const prop of parsed.properties) {
    properties.push({ name: prop.label, values: [[prop.value, 0]] });
  }

  const implicitMods: string[] = [];
  const explicitMods: string[] = [];
  const runeMods: string[] = [];
  const enchantMods: string[] = [];
  const modDetails: CompanionModDetail[] = [];

  for (const mod of parsed.mods) {
    const lines = mod.lines.map(renderPartLine).filter(Boolean);
    if (!lines.length) continue;
    if (mod.kind === "implicit") implicitMods.push(...lines);
    else if (mod.kind === "rune") runeMods.push(...lines);
    else if (mod.kind === "enchant") enchantMods.push(...lines);
    else explicitMods.push(...lines);

    const detail: CompanionModDetail = {
      kind: mod.kind,
      text: renderMod(mod)
    };
    if (mod.origin) detail.origin = mod.origin;
    if (mod.name) detail.name = mod.name;
    if (typeof mod.tier === "number") detail.tier = mod.tier;
    if (mod.tags) detail.tags = mod.tags;
    if (typeof mod.roll === "number" && Number.isFinite(mod.roll)) {
      detail.roll = Math.round(mod.roll * 100) / 100;
    }
    // Keep bounds for the popover without changing trade or comparator text.
    if (mod.lines.some(line => line.some(part => part.min !== undefined && part.max !== undefined))) {
      detail.displayLines = mod.lines.map(line => line.map(part => ({
        text: part.text ?? part.shown ?? (part.value !== undefined ? String(part.value) : ""),
        ...(part.min !== undefined && part.max !== undefined ? { range: { min: part.min, max: part.max } } : {})
      })));
    }
    modDetails.push(detail);
  }

  const runeSockets = (parsed.sockets?.match(/S/g) ?? []).map(() => ({ socketType: "rune" }));

  const gggItem: Record<string, unknown> = {
    ...(options?.id ? { id: options.id } : {}),
    name,
    typeLine,
    baseType,
    identified: !parsed.unidentified,
    ...(typeof parsed.itemLevel === "number" ? { itemLevel: parsed.itemLevel } : {}),
    frameType: FRAME_TYPE_BY_RARITY[parsed.rarity] ?? 0,
    realm: "poe2",
    ...(options?.slot ? { inventoryId: options.slot } : {}),
    requirements,
    properties,
    implicitMods,
    explicitMods,
    runeMods,
    enchantMods,
    corrupted: Boolean(parsed.corrupted),
    ...(parsed.mirrored ? { mirrored: true } : {}),
    gemSockets: runeSockets
  };

  return { gggItem, modDetails };
}

const PT_HINT = /\b(de|da|do|das|dos|para|com|sem|todas|todos|aumento|reduzido|resistência|vida|armadura|evasão|dano|velocidade|habilidades)\b/i;

export function parseCompanionItem(
  rawText: string,
  options?: { slot?: CompanionSlot }
): CompanionCopiedItem | null {
  const cleaned = rawText.replace(/\r/g, "").trim();
  if (!looksLikeItem(cleaned)) return null;

  const isPt = isPtItemText(cleaned);
  const gameLang: "en" | "pt" = isPt ? "pt" : "en";
  const englishText = isPt ? translateItemText(cleaned, getPtDicts()) : cleaned;
  const parsed = parseItem(englishText);
  if (!parsed) return null;

  const { gggItem, modDetails } = toGggItem(parsed, { slot: options?.slot });
  const untranslatedLines = isPt
    ? modDetails.filter((m) => PT_HINT.test(m.text)).map((m) => m.text)
    : [];

  return {
    rawText: cleaned,
    gameLang,
    advanced: parsed.advanced,
    name: parsed.name,
    base: parsed.base || parsed.name,
    itemClass: parsed.itemClass,
    rarity: parsed.rarity,
    itemLevel: parsed.itemLevel,
    corrupted: parsed.corrupted,
    parsed: parsed as unknown as Record<string, unknown>,
    gggItem,
    modDetails,
    untranslatedLines,
    assignedSlot: options?.slot ?? null,
    capturedAt: new Date().toISOString()
  };
}
