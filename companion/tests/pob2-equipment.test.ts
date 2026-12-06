import { describe, expect, it } from "vitest";
import { parsePob2Xml } from "../main/pob2-importer";

describe("imported build equipment", () => {
  it("uses the selected PoB set and keeps alternate weapons in their own slots", () => {
    const build = parsePob2Xml(`<PathOfBuilding>
      <Items activeItemSet="2">
        <Item id="1">
Rarity: RARE
Old Spear
Hardwood Spear
        </Item>
        <Item id="2">
Rarity: RARE
New Spear
Hardwood Spear
{fractured}{range:0.5}+25% to Fire Resistance
        </Item>
        <Item id="3">
Rarity: NORMAL
Leather Buckler
        </Item>
        <ItemSet id="1"><Slot name="Weapon 1" itemId="1" /><Slot name="Ring 1" itemId="3" /></ItemSet>
        <ItemSet title="Act 2" id="2">
          <Slot itemId="2" name="Weapon 1" />
          <Slot name="Weapon 1 Swap" itemId="1" />
          <Slot name="Weapon 2 Swap" itemId="3" />
        </ItemSet>
      </Items>
    </PathOfBuilding>`);
    expect(build.targetSlots).toEqual({
      Weapon: { slot: "Weapon", name: "New Spear", base: "Hardwood Spear", keyStats: ["+25% to Fire Resistance"] },
      Weapon2: { slot: "Weapon2", name: "Old Spear", base: "Hardwood Spear", keyStats: [] },
      Offhand2: { slot: "Offhand2", name: "Leather Buckler", base: undefined, keyStats: [] }
    });
  });

  it("still reads older exports with direct item slots", () => {
    const build = parsePob2Xml('<PathOfBuilding><Items><Item id="1">Leather Buckler</Item><Slot name="Weapon 2" itemId="1"/></Items></PathOfBuilding>');
    expect(build.targetSlots.Offhand?.name).toBe("Leather Buckler");
  });

  it("drops embedded ModRange elements before extracting attributes and retains implicit boundaries", () => {
    const build = parsePob2Xml(`<PathOfBuilding><Items><Item id="1">
Rarity: RARE
Test Helmet
Iron Hat
Implicits: 1
+15 to Strength
10% increased maximum Life
<ModRange
  id="1"
  range="0.5" />
+25% to Fire Resistance<ModRange id="2" range="1"/>
&lt;ModRange id="3" range="0.1"/&gt;
</Item><Slot name="Helmet" itemId="1"/></Items></PathOfBuilding>`);
    expect(build.targetSlots.Helm).toEqual({
      slot: "Helm", name: "Test Helmet", base: "Iron Hat",
      keyStats: ["+15 to Strength", "10% increased maximum Life", "+25% to Fire Resistance"],
      modKinds: ["implicit", "explicit", "explicit"]
    });
  });
});
