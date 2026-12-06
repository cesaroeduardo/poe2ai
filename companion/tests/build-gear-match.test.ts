import { describe, expect, it } from "vitest";
import { getBuildGearMatch, getBuildGearMatches } from "../shared/build-gear-match";
import type { CompanionEquippedGear, CompanionSlot, ImportedDotBuild } from "../shared/types";

function item(slot: CompanionSlot, name: string, mods: string[] = []): CompanionEquippedGear {
  return {
    id: slot, characterId: "test", rawText: "", gameLang: "en", slot,
    name, base: name, itemClass: "", rarity: "Rare", corrupted: false,
    modDetails: mods.map(text => ({ kind: "explicit", text })), updatedAt: ""
  };
}

function build(targetSlots: ImportedDotBuild["targetSlots"]): ImportedDotBuild {
  return {
    name: "Teste", className: null, ascendancy: null, level: null, mainSkill: null,
    skills: [], targetSlots, notes: [], importedAt: ""
  };
}

describe("build equipment match", () => {
  it("counts same descriptions regardless of rolls, distinguishes elements, and reports empty exact slots", () => {
    const target = build({
      Boots: { slot: "Boots", name: "Alvo", keyStats: ["+95 to maximum Life", "+32% to Fire Resistance"] },
      Ring2: { slot: "Ring2", name: "Alvo", keyStats: ["Adds 1-4 Cold Damage", "Adds 10-15 Cold Damage"] }
    });
    expect(getBuildGearMatch(target, {
      Boots: item("Boots", "Bota", ["+20 to maximum Life\n+25% to Cold Resistance"]),
      Ring: item("Ring", "Anel", ["Adds 1-4 Cold Damage"])
    })).toEqual({ matched: 1, different: 1, missing: 1, total: 3, targetSlots: 2 });
  });

  it("matches a name-only target without assigning partial credit to unrelated gear", () => {
    const target = build({ Weapon2: { slot: "Weapon2", name: "Reference", keyStats: [] } });
    expect(getBuildGearMatch(target, { Weapon2: item("Weapon2", "reference") }).matched).toBe(1);
    expect(getBuildGearMatch(target, { Weapon2: item("Weapon2", "other") }).different).toBe(1);
  });

  it("reports no comparable criteria for metadata-only builds", () => {
    expect(getBuildGearMatch(build({}), {}).total).toBe(0);
  });

  it("shows distinct attributes and scores for each exact slot, including an empty or unlisted hand", () => {
    const target = build({
      Weapon2: { slot: "Weapon2", name: "Cajado", keyStats: ["+28 to maximum Life", "+40 to maximum Life", "+11% to Cold Resistance"] },
      Ring: { slot: "Ring", name: "Selo", keyStats: [] },
      Charm: { slot: "Charm", name: "Item", keyStats: [] }
    });
    const equipped = item("Weapon2", "Similar", ["+57 to maximum Life"]);
    expect(getBuildGearMatches(target, { Weapon2: equipped, Ring2: item("Ring2", "Selo") })).toMatchObject([
      { slot: "Weapon2", target: target.targetSlots.Weapon2, equipped, matched: 1, total: 2, different: 1, missing: 0,
        attributes: [{ text: "+28 to maximum Life", matched: true }, { text: "+11% to Cold Resistance", matched: false }] },
      { slot: "Ring", target: target.targetSlots.Ring, equipped: undefined, matched: 0, total: 1, different: 0, missing: 1, attributes: [] }
    ]);
  });

  it("ignores saved XML sliders in the visible attributes and match denominator", () => {
    const target = build({ Helm: { slot: "Helm", name: "Hat", keyStats: ["<ModRange id=\"1\" range=\"0.5\"/>",
      "&lt;ModRange id=\"2\" range=\"0.4\"/&gt;", "+32% to Fire Resistance<ModRange id=\"3\" range=\"0.2\"/>"] } });
    const [result] = getBuildGearMatches(target, { Helm: item("Helm", "Hat", ["+21% to Fire Resistance"]) });
    expect(result.attributes).toEqual([{ text: "+32% to Fire Resistance", matched: true }]);
    expect(result.total).toBe(1);
  });

  it("classifies known explicit affixes without relabeling an implicit or a freeform stat", () => {
    const target = build({ Helm: { slot: "Helm", name: "Hat",
      keyStats: ["+15 to Strength", "10% increased maximum Life", "+25% to Fire Resistance", "An unknown crafted effect"],
      modKinds: ["implicit", "explicit", "explicit", null]
    } });
    const [result] = getBuildGearMatches(target, {});
    expect(result.attributes.map(a => a.kind)).toEqual(["implicit", "prefix", "suffix", undefined]);
    expect(result.total).toBe(4);
  });
});
