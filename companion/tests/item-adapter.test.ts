import { describe, expect, it } from "vitest";
import { parseCompanionItem } from "../shared/item-adapter";

describe("companion item-adapter", () => {
  it("parses English Ctrl+Alt+C advanced item with tiers and roll quality", () => {
    const raw = `Item Class: Helmets
Rarity: Rare
Crackling Circlet
Phrecia Circlet
--------
Energy Shield: 88 (augmented)
--------
Requirements:
Level: 33
Int: 72
--------
Item Level: 45
--------
{ Prefix Modifier "Vigorous" (Tier: 3) — Life }
+52(50-59) to maximum Life
{ Suffix Modifier "of the Drake" (Tier: 4) — Elemental, Fire, Resistance }
+27(24-29)% to Fire Resistance`;

    const parsed = parseCompanionItem(raw, { slot: "Helm" });
    expect(parsed).not.toBeNull();
    expect(parsed?.gameLang).toBe("en");
    expect(parsed?.advanced).toBe(true);
    expect(parsed?.gggItem.inventoryId).toBe("Helm");
    expect(parsed?.gggItem.frameType).toBe(2);
    expect(parsed?.modDetails).toHaveLength(2);
    expect(parsed?.modDetails[0].tier).toBe(3);
    expect(parsed?.modDetails[0].roll).toBeCloseTo(0.22, 1);
  });

  it("parses Portuguese Ctrl+Alt+C item and translates headers/labels/stats", () => {
    const raw = `Classe do Item: Elmos
Raridade: Raro
Coroa Relampejante
Elmo de Ferro
--------
Armadura: 120 (aumentado)
--------
Requer: Nível 33, 45 For
--------
Nível do Item: 45
--------
{ Modificador de Prefixo "Vigoroso" (Nível: 2) — Vida }
+65(60-69) de Vida máxima
{ Modificador de Sufixo "da Chama" (Nível: 3) — Resistência }
+31(30-35)% de Resistência a Fogo`;

    const parsed = parseCompanionItem(raw);
    expect(parsed).not.toBeNull();
    expect(parsed?.gameLang).toBe("pt");
    expect(parsed?.advanced).toBe(true);
    expect(parsed?.itemClass).toBe("Helmets");
    expect(parsed?.rarity).toBe("Rare");
    expect(parsed?.itemLevel).toBe(45);
    expect(parsed?.modDetails[0].tier).toBe(2);
    expect(parsed?.modDetails[0].text).toBe("+65 to maximum Life");
    expect(parsed?.modDetails[1].text).toBe("+31% to Fire Resistance");
    expect(parsed?.modDetails[1].displayLines?.[0]).toContainEqual({ text: "+31", range: { min: 30, max: 35 } });
  });

  it("preserves each confirmed roll range for display without changing item or trade text", () => {
    const raw = `Item Class: Belts
Rarity: Rare
Storm Strap
Double Belt
--------
Item Level: 68
--------
{ Implicit Modifier — Charm }
29(20-30)% increased Charm Charges gained
{ Prefix Modifier "Spiked" (Tier: 2) — Physical }
71(64-97) to 134(98-145) Physical Thorns Damage
{ Suffix Modifier "of the Drake" (Tier: 3) — Resistance }
+32% to Lightning Resistance`;

    const item = parseCompanionItem(raw);
    expect(item?.modDetails[0].displayLines?.[0]).toContainEqual({ text: "29", range: { min: 20, max: 30 } });
    expect(item?.modDetails[1].displayLines?.[0]).toEqual([
      { text: "71", range: { min: 64, max: 97 } },
      { text: " to " },
      { text: "134", range: { min: 98, max: 145 } },
      { text: " Physical Thorns Damage" }
    ]);
    expect(item?.modDetails[1].text).toBe("71 to 134 Physical Thorns Damage");
    expect(item?.gggItem.explicitMods).toContain("71 to 134 Physical Thorns Damage");
    expect(item?.modDetails[2].displayLines).toBeUndefined();
  });

  it("marks basic Ctrl+C items as advanced: false", () => {
    const raw = `Item Class: Rings
Rarity: Rare
Storm Band
Iron Ring
--------
Item Level: 20
--------
+24 to maximum Life
+18% to Cold Resistance`;

    const parsed = parseCompanionItem(raw);
    expect(parsed).not.toBeNull();
    expect(parsed?.advanced).toBe(false);
    expect(parsed?.modDetails.length).toBe(2);
  });
});
