import { describe, expect, it } from "vitest";
import { parsePob2Xml } from "../main/pob2-importer";
import { parseDotBuildText } from "../shared/dotbuild";
import { getBuildGearMatches } from "../shared/build-gear-match";
import type { CompanionEquippedGear } from "../shared/types";

describe("build modifier metadata", () => {
  it("keeps rune and enchant groups for XML and JSON imports", () => {
    const xml = parsePob2Xml(`<PathOfBuilding><Items>
      <Item id="1">
Rarity: RARE
Test Helmet
Iron Hat
Implicits: 0
{rune}{range:0.5}+14% to Fire Resistance
{enchant}Grants a skill
      </Item>
      <Slot name="Helmet" itemId="1" />
    </Items></PathOfBuilding>`);
    const json = parseDotBuildText(JSON.stringify({ equipment: { Helmet: { name: "Test Helmet", mods: [
      "{rune}{range:0.5}+14% to Fire Resistance", "{rune}", "Grants a skill {enchant}"
    ] } } }));
    for (const build of [xml, json]) {
      expect(build.targetSlots.Helm?.keyStats).toEqual(["+14% to Fire Resistance", "Grants a skill"]);
      expect(build.targetSlots.Helm?.modKinds).toEqual(["rune", "enchant"]);
    }
  });

  it("cleans saved attributes without reimport and matches marked runes only to runes", () => {
    const build = parseDotBuildText("name: Test");
    build.targetSlots.Helm = { slot: "Helm", name: "Iron Hat",
      keyStats: ["{rune}{range:0.5}+14% to Fire Resistance", "{rune}", "A special effect"] };
    const base: CompanionEquippedGear = {
      id: "h", characterId: "c", rawText: "", gameLang: "en", slot: "Helm", name: "Iron Hat",
      base: "Iron Hat", itemClass: "Helmet", rarity: "Rare", corrupted: false, updatedAt: "",
      modDetails: [{ kind: "explicit", text: "+23% to Fire Resistance" }]
    };
    const [prefix] = getBuildGearMatches(build, { Helm: base });
    expect(prefix.total).toBe(2);
    expect(prefix.attributes).toEqual([
      { text: "+14% to Fire Resistance", kind: "rune", matched: false },
      { text: "A special effect", matched: false }
    ]);
    const [rune] = getBuildGearMatches(build, { Helm: { ...base, modDetails: [{ kind: "rune", text: "+10% to Fire Resistance" }] } });
    expect(rune.attributes[0].matched).toBe(true);
  });
});
