import type { CompanionModDetail } from "./types";

const GROUPS = [
  ["implicit", "Implícitos"],
  ["prefix", "Prefixos"],
  ["suffix", "Sufixos"],
  ["rune", "Runas"],
  ["enchant", "Encantamentos"],
  ["unique", "Modificadores únicos"],
  ["other", "Outros modificadores"]
] as const;

export function groupInventoryMods(mods: CompanionModDetail[]) {
  return GROUPS.map(([kind, label]) => ({
    kind,
    label,
    mods: mods.filter(mod => kind === "other"
      ? !GROUPS.slice(0, -1).some(([knownKind]) => knownKind === mod.kind)
      : mod.kind === kind)
  })).filter(group => group.mods.length > 0);
}
