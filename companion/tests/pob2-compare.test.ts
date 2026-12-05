import zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import { importPob2Source } from "../main/pob2-importer";
import { compareItemForUpgrade, detectSlotForItem } from "../shared/pob2-compare";
import type { CompanionCopiedItem, CompanionEquippedGear } from "../shared/types";

describe("PoB2 Importer & Comparator", () => {
  it("decodes a compressed PoB2 share code and maps target slots", async () => {
    const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding>
  <Build level="92" className="Monk" ascendClassName="Invoker" />
  <Skills>
    <Skill mainActiveSkill="1">
      <Gem nameSpec="Ice Strike" />
    </Skill>
  </Skills>
  <Items>
    <Item id="1">
Rarity: RARE
Storm Stride
Expert Laced Boots
+95 to maximum Life
30% increased Movement Speed
+35% to Fire Resistance
    </Item>
    <ItemSet id="1">
      <Slot name="Boots" itemId="1" />
    </ItemSet>
  </Items>
</PathOfBuilding>`;

    const shareCode = zlib.deflateSync(Buffer.from(sampleXml, "utf8")).toString("base64url");
    const parsed = await importPob2Source(shareCode);

    expect(parsed.className).toBe("Monk");
    expect(parsed.ascendancy).toBe("Invoker");
    expect(parsed.level).toBe(92);
    expect(parsed.mainSkill).toBe("Ice Strike");
    expect(parsed.targetSlots.Boots?.name).toBe("Storm Stride");
    expect(parsed.targetSlots.Boots?.keyStats).toContain("+95 to maximum Life");
    expect(parsed.targetSlots.Boots?.keyStats).toContain("30% increased Movement Speed");
  });

  it("auto-detects item slots (EN & PT) and computes upgrade deltas + PoB2 match", () => {
    const boots: CompanionCopiedItem = {
      rawText: "",
      gameLang: "en",
      advanced: false,
      name: "Gale Treads",
      base: "Expert Laced Boots",
      itemClass: "Boots",
      rarity: "Rare",
      itemLevel: 82,
      corrupted: false,
      parsed: {},
      gggItem: {},
      modDetails: [
        { kind: "explicit", text: "+110 to maximum Life" },
        { kind: "explicit", text: "35% increased Movement Speed" },
        { kind: "explicit", text: "+40% to Fire Resistance" }
      ],
      untranslatedLines: [],
      assignedSlot: null,
      capturedAt: new Date().toISOString()
    };

    const equipped: Partial<Record<"Boots", CompanionEquippedGear>> = {
      Boots: {
        id: "eq-1",
        characterId: "c1",
        slot: "Boots",
        rawText: "",
        gameLang: "en",
        name: "Old Boots",
        base: "Laced Boots",
        itemClass: "Boots",
        rarity: "Rare",
        corrupted: false,
        modDetails: [
          { kind: "explicit", text: "+60 to maximum Life" },
          { kind: "explicit", text: "20% increased Movement Speed" }
        ],
        updatedAt: new Date().toISOString()
      }
    };

    expect(detectSlotForItem(boots)).toBe("Boots");
    expect(detectSlotForItem({ itemClass: "Anéis", base: "Anel de Ouro", name: "Anel" })).toBe("Ring");

    const cmp = compareItemForUpgrade(boots, equipped, {
      name: "Invoker · Ice Strike",
      className: "Monk",
      ascendancy: "Invoker",
      level: 92,
      mainSkill: "Ice Strike",
      skills: ["Ice Strike"],
      targetSlots: {
        Boots: {
          slot: "Boots",
          name: "Storm Stride",
          keyStats: ["+95 to maximum Life", "30% increased Movement Speed", "+35% to Fire Resistance"]
        }
      },
      notes: [],
      importedAt: new Date().toISOString()
    });

    expect(cmp.detectedSlot).toBe("Boots");
    expect(cmp.verdict).toBe("upgrade");
    expect(cmp.scoreDelta).toBeGreaterThan(50);
    expect(cmp.pobTarget?.matchPercent).toBe(100);
  });
});
