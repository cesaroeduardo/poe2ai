import { describe, expect, it } from "vitest";
import { getInventoryGhostBase } from "../shared/inventory-ghosts";
import { resolveItemIconUrl } from "../shared/item-icons";
import { POE2_CLASSES } from "../shared/poe2-classes";
import { COMPANION_SLOTS } from "../shared/types";

describe("inventory placeholders", () => {
  it("uses the spear and buckler for Huntress in both sets, including PT-BR", () => {
    expect(getInventoryGhostBase("Weapon", "Huntress")).toBe("Hardwood Spear");
    expect(getInventoryGhostBase("Weapon2", "Caçadora")).toBe("Hardwood Spear");
    expect(getInventoryGhostBase("Offhand2", "Caçadora")).toBe("Leather Buckler");
  });

  it("uses class archetypes without suggesting an offhand for the two-handed examples", () => {
    expect(getInventoryGhostBase("Weapon", "Monk")).toBe("Wrapped Quarterstaff");
    expect(getInventoryGhostBase("Offhand", "Mercenary")).toBeNull();
    expect(getInventoryGhostBase("Offhand", "Ranger")).toBe("Broadhead Quiver");
    expect(getInventoryGhostBase("BodyArmour", "Witch")).not.toBe(getInventoryGhostBase("BodyArmour", "Warrior"));
    expect(getInventoryGhostBase("Ring", "Unknown")).toBe(getInventoryGhostBase("Ring", "Huntress"));
    expect(getInventoryGhostBase("Weapon", null, "Amazon")).toBe("Hardwood Spear");
  });

  it("uses existing catalog icons for all known classes and neutral slots", () => {
    for (const className of [null, ...POE2_CLASSES.map(c => c.id)]) {
      for (const slot of COMPANION_SLOTS) {
        const base = getInventoryGhostBase(slot, className);
        if (base) expect(resolveItemIconUrl({ base }), `${className}/${slot}: ${base}`).not.toBeNull();
      }
    }
  });
});
