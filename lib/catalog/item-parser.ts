import namesPt from "@/data/guide-catalog/names-pt.json";
import { buildDicts, isPtItemText, statKey, translateItemText, type PtDicts, type StatMap } from "@/data/guide-catalog/parser/item-lang";
import { parseItem } from "@/data/guide-catalog/parser/item-parser";
import { parsedItemToGgg } from "@/lib/catalog/convert-item";
import type { CompanionSlot, ParseItemResult } from "@/lib/catalog/types";

/**
 * Common PoE2 Portuguese -> English stat templates so server-side parsing works out of the box
 * even without live GGG trade-data stat caches. Any modifier line not matched here is preserved
 * verbatim by item-lang.ts and reported in untranslatedLines.
 */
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
  ["+# ao Nível de todas as Habilidades de Lacaio", "+# to Level of all Minion Skills"],
  ["Adiciona # a # de Dano Físico a Ataques", "Adds # to # Physical Damage to Attacks"],
  ["Adiciona # a # de Dano de Fogo a Ataques", "Adds # to # Fire Damage to Attacks"],
  ["Adiciona # a # de Dano de Frio a Ataques", "Adds # to # Cold Damage to Attacks"],
  ["Adiciona # a # de Dano Elétrico a Ataques", "Adds # to # Lightning Damage to Attacks"]
];

let cachedDicts: PtDicts | null = null;

function buildBuiltinStatMap(): StatMap {
  const map: StatMap = new Map();
  for (const [pt, en] of BUILTIN_PT_STATS) {
    const key = statKey(pt);
    const list = map.get(key) ?? [];
    list.push({ pt, en });
    map.set(key, list);
  }
  return map;
}

function getPtDicts(): PtDicts {
  if (!cachedDicts) {
    const rawNames = namesPt as {
      classes?: Record<string, string>;
      bases?: Record<string, string>;
      uniques?: Record<string, string>;
      items?: Record<string, string>;
    };
    cachedDicts = buildDicts(rawNames, buildBuiltinStatMap());
  }
  return cachedDicts;
}

/** Matches item-text.cjs looksLikeItem check for both English and Portuguese clients. */
export function looksLikeItemText(text: string): boolean {
  return (
    (/^Item Class: /m.test(text) && /^Rarity: /m.test(text)) ||
    (/^Classe do Item: /m.test(text) && /^Raridade: /m.test(text))
  );
}

const PORTUGUESE_WORD_HINT = /\b(de|da|do|das|dos|para|com|sem|todas|todos|aumento|reduzido|resistência|vida|armadura|evasão|dano|velocidade|habilidades)\b/i;

export function parseCopiedItemText(
  rawText: string,
  options?: { id?: string; slot?: CompanionSlot }
): ParseItemResult | { ok: false; error: string } {
  const trimmed = rawText.replace(/\r/g, "").trim();
  if (!trimmed || !looksLikeItemText(trimmed)) {
    return {
      ok: false,
      error: "Input does not look like a Path of Exile 2 item copied with Ctrl+C or Ctrl+Alt+C."
    };
  }

  const isPt = isPtItemText(trimmed);
  const gameLang: "en" | "pt" = isPt ? "pt" : "en";
  const englishText = isPt ? translateItemText(trimmed, getPtDicts()) : trimmed;
  const parsed = parseItem(englishText);

  if (!parsed) {
    return {
      ok: false,
      error: "Unable to parse item text."
    };
  }

  const { gggItem, modDetails } = parsedItemToGgg(parsed, options);
  const untranslatedLines: string[] = [];

  if (isPt) {
    for (const detail of modDetails) {
      if (PORTUGUESE_WORD_HINT.test(detail.text)) {
        untranslatedLines.push(detail.text);
      }
    }
  }

  return {
    ok: true,
    gameLang,
    advanced: parsed.advanced,
    parsed,
    gggItem,
    modDetails,
    untranslatedLines
  };
}
