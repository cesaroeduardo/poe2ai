import { findPoe2Class, type Poe2ClassInfo } from "./poe2-classes";
import type { CompanionSlot } from "./types";

const DEFAULT_BASES: Record<CompanionSlot, string> = {
  Weapon: "Dualstring Bow", Weapon2: "Dualstring Bow",
  Offhand: "Blazon Crest Shield", Offhand2: "Blazon Crest Shield",
  Helm: "Closed Helm", BodyArmour: "Golden Plate", Gloves: "Layered Gauntlets", Boots: "Laced Boots",
  Amulet: "Stellar Amulet", Ring: "Gold Ring", Ring2: "Gold Ring", Belt: "Wide Belt",
  Flask: "Ultimate Life Flask", Flask2: "Ultimate Mana Flask",
  Charm: "Antidote Charm", Charm2: "Antidote Charm", Charm3: "Antidote Charm"
};

const CLASS_WEAPONS: Record<string, { weapon: string; offhand: string | null }> = {
  Warrior: { weapon: "Slim Mace", offhand: "Splintered Tower Shield" },
  Monk: { weapon: "Wrapped Quarterstaff", offhand: null },
  Mercenary: { weapon: "Makeshift Crossbow", offhand: null },
  Ranger: { weapon: "Crude Bow", offhand: "Broadhead Quiver" },
  Sorceress: { weapon: "Ashen Staff", offhand: null },
  Witch: { weapon: "Rattling Sceptre", offhand: "Twig Focus" },
  Huntress: { weapon: "Hardwood Spear", offhand: "Leather Buckler" },
  Druid: { weapon: "Changeling Talisman", offhand: null },
  Duelist: { weapon: "Commander Sword", offhand: "Blazon Crest Shield" },
  Shadow: { weapon: "Simple Dagger", offhand: "Leather Buckler" }
};

const DEFENCES: Record<Poe2ClassInfo["attr"], Pick<Record<CompanionSlot, string>, "Helm" | "BodyArmour" | "Gloves" | "Boots">> = {
  Str: { Helm: "Rusted Greathelm", BodyArmour: "Rusted Cuirass", Gloves: "Stocky Mitts", Boots: "Rough Greaves" },
  Dex: { Helm: "Shabby Hood", BodyArmour: "Leather Vest", Gloves: "Suede Bracers", Boots: "Rawhide Boots" },
  Int: { Helm: "Twig Circlet", BodyArmour: "Tattered Robe", Gloves: "Torn Gloves", Boots: "Straw Sandals" },
  "Str/Dex": { Helm: "Brimmed Helm", BodyArmour: "Chain Mail", Gloves: "Ringmail Gauntlets", Boots: "Mail Sabatons" },
  "Str/Int": { Helm: "Druidic Crown", BodyArmour: "Pelt Mantle", Gloves: "Braided Cuffs", Boots: "Pelt Leggings" },
  "Dex/Int": { Helm: "Hewn Mask", BodyArmour: "Monastic Garb", Gloves: "Gauze Wraps", Boots: "Frayed Shoes" }
};

export function getInventoryGhostBase(slot: CompanionSlot, className?: string | null, ascendancy?: string | null): string | null {
  const info = findPoe2Class(className) ?? findPoe2Class(ascendancy);
  const preset = info ? CLASS_WEAPONS[info.id] : undefined;
  if (preset && (slot === "Weapon" || slot === "Weapon2")) return preset.weapon;
  if (preset && (slot === "Offhand" || slot === "Offhand2")) return preset.offhand;
  if (info && (slot === "Helm" || slot === "BodyArmour" || slot === "Gloves" || slot === "Boots")) return DEFENCES[info.attr][slot];
  return DEFAULT_BASES[slot];
}
