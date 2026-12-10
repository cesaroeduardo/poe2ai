import { describe, expect, it } from "vitest";
import catalog from "../vendor/pob2-skills/catalog.json";
import { getSupportGemIconUrl } from "../shared/support-gem-icons";

function art(name: string) {
  const gem = catalog.gems.find((entry) => entry.name === name);
  return gem ? getSupportGemIconUrl(gem.id) : undefined;
}

describe("verified support gem artwork", () => {
  it("resolves Impending Doom to its specific game icon", () => {
    expect(art("Impending Doom")).toBe("https://cdn.poe2db.tw/image/Art/2DArt/SkillIcons/Support/ImpendingDoomSupport.webp");
  });

  it("uses shared art for supported tiers, but not for unrelated or unknown gems", () => {
    expect(art("Brutality I")).toContain("/BrutalitySupport.webp");
    expect(art("Brutality II")).toBe(art("Brutality I"));
    expect(art("Contagion")).toBeUndefined();
    expect(getSupportGemIconUrl("toString")).toBeUndefined();
  });
});
