import type { PobTargetModKind, TargetSlotSpec } from "./dotbuild";
import { buildModSignature, readBuildMod } from "./build-mod-text";
import affixCatalog from "../vendor/pob2-skills/item-affixes.json";
import { COMPANION_SLOTS, type CompanionEquippedGear, type CompanionSlot, type ImportedDotBuild } from "./types";

function normalize(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
}

const prefixes = new Set(affixCatalog.prefix);
const suffixes = new Set(affixCatalog.suffix);
const ambiguousLegacy = new Set(affixCatalog.legacyAmbiguous);
type AttributeKind = "implicit" | "prefix" | "suffix" | "rune" | "enchant" | "other";
type TargetAttribute = { text: string; matched: boolean; kind?: AttributeKind };

function classify(signature: string, imported: PobTargetModKind | null | undefined): AttributeKind | undefined {
  if (imported === "implicit" || imported === "other" || imported === "rune" || imported === "enchant") return imported;
  if (!imported && ambiguousLegacy.has(signature)) return undefined;
  if (prefixes.has(signature)) return "prefix";
  if (suffixes.has(signature)) return "suffix";
}
export type BuildGearSlotMatch = {
  slot: CompanionSlot; target: TargetSlotSpec; equipped?: CompanionEquippedGear;
  attributes: TargetAttribute[]; matched: number; different: number; missing: number; total: number;
};
type EquippedGear = Partial<Record<CompanionSlot, CompanionEquippedGear>>;

export function getBuildGearMatches(build: ImportedDotBuild, gear: EquippedGear): BuildGearSlotMatch[] {
  return COMPANION_SLOTS.flatMap(slot => {
    const target = build.targetSlots[slot];
    if (!target) return [];
    const mods = new Map<string, Omit<TargetAttribute, "matched">>();
    target.keyStats.forEach((raw, index) => {
      const parsed = readBuildMod(raw);
      const signature = buildModSignature(parsed.text);
      if (!signature) return;
      const kind = classify(signature, parsed.kind ?? target.modKinds?.[index]);
      const key = kind === "rune" || kind === "enchant" ? kind + ":" + signature : signature;
      if (!mods.has(key)) mods.set(key, { text: parsed.text, ...(kind ? { kind } : {}) });
    });
    const targetName = normalize(target.name || target.base || "");
    if (!mods.size && (!targetName || targetName === "item")) return [];
    const equipped = gear[slot];
    const actualMods = new Set(equipped?.modDetails.flatMap(mod => mod.text.split(/\r?\n/).flatMap(line => {
      const signature = buildModSignature(line);
      return mod.kind === "rune" || mod.kind === "enchant" ? [signature, mod.kind + ":" + signature] : [signature];
    })));
    const attributes = [...mods].map(([key, attribute]) => ({ ...attribute, matched: actualMods.has(key) }));
    const namedMatch = equipped
      ? [equipped.name, equipped.base].some(value => normalize(value) === targetName)
      : false;
    const matched = mods.size ? attributes.filter(attribute => attribute.matched).length : Number(namedMatch);
    const total = mods.size || 1;
    return [{ slot, target, equipped, attributes, matched, total, different: equipped ? total - matched : 0, missing: equipped ? 0 : total }];
  });
}

export function getBuildGearMatch(
  build: ImportedDotBuild,
  gear: EquippedGear
) {
  const slots = getBuildGearMatches(build, gear);
  const sum = slots.reduce((current, slot) => ({
    matched: current.matched + slot.matched,
    different: current.different + slot.different,
    missing: current.missing + slot.missing,
    total: current.total + slot.total,
  }), { matched: 0, different: 0, missing: 0, total: 0 });
  return { ...sum, targetSlots: slots.length };
}
