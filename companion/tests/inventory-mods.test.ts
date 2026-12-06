import { describe, expect, it } from "vitest";
import { groupInventoryMods } from "../shared/inventory-mods";
import { parseCompanionItem } from "../shared/item-adapter";

describe("inventory modifiers", () => {
  it("groups the game's advanced copy by kind and preserves tier data", () => {
    const parsed = parseCompanionItem(`Item Class: Belts
Rarity: Rare
Test Strap
Double Belt
--------
Item Level: 68
--------
{ Suffix Modifier "of the Drake" (Tier: 3) — Resistance }
+32(31-35)% to Lightning Resistance
{ Implicit Modifier }
20% increased Charm Charges gained
{ Prefix Modifier "Healthy" (Tier: 1) — Life }
+80(75-85) to maximum Life`);
    expect(parsed?.advanced).toBe(true);
    const groups = groupInventoryMods(parsed!.modDetails);
    expect(groups.map(g => g.kind)).toEqual(["implicit", "prefix", "suffix"]);
    expect(groups[1].mods[0].tier).toBe(1);
    expect(groups[2].mods[0].tier).toBe(3);
  });

  it("keeps modifiers with no known family instead of guessing a prefix or suffix", () => {
    const groups = groupInventoryMods([
      { kind: "explicit", text: "+10 to maximum Life" },
      { kind: "rune", text: "Gain 1 Rage on Melee Hit" },
      { kind: "unknown", text: "Special modifier" }
    ]);
    expect(groups.map(g => g.kind)).toEqual(["rune", "other"]);
    expect(groups[1].mods.map(m => m.text)).toEqual(["+10 to maximum Life", "Special modifier"]);
  });
});
