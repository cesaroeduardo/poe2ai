import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findPoe2Class, getPoe2PortraitUrl, POE2_CLASSES } from "@/lib/poe2-classes";
import { launchSkillEntries, POE2_LAUNCH_GEMS } from "@/lib/poe2-launch-gems";

describe("PoE2 classes", () => {
  it("treats Shadow and Duelist as classes and Infiltrator as a Shadow ascendancy", () => {
    expect(POE2_CLASSES.map((entry) => entry.id)).toEqual(
      expect.arrayContaining(["Shadow", "Duelist"])
    );
    expect(POE2_CLASSES.map((entry) => entry.id)).not.toContain("Infiltrator");
    expect(findPoe2Class("Shadow")?.ascendancies).toEqual(["Assassin", "Infiltrator"]);
    expect(findPoe2Class("Sombra")?.id).toBe("Shadow");
    expect(findPoe2Class("Infiltrator")?.id).toBe("Shadow");
    expect(findPoe2Class("Duelista")?.ascendancies).toEqual(["Knight", "Master of Arms"]);
    expect(findPoe2Class("Master of Arms")?.id).toBe("Duelist");
    expect(findPoe2Class("Master-at-Arms")?.id).toBe("Duelist");
    expect(findPoe2Class("Master at Arms")?.id).toBe("Duelist");
    expect(findPoe2Class("Duelist")?.portraitUrl).toContain("DuelistBaseIllustration.webp");
    expect(findPoe2Class("Shadow")?.portraitUrl).toContain("ShadowBaseIllustration.webp");
    expect(getPoe2PortraitUrl("Duelist", "Knight")).toContain("DuelistBaseIllustration.webp");
    expect(getPoe2PortraitUrl("Shadow", "Assassin")).toContain("ShadowBaseIllustration.webp");
    expect(getPoe2PortraitUrl("Shadow", "Infiltrator")).toContain("ShadowBaseIllustration.webp");
    expect(getPoe2PortraitUrl("Duelist", "Master of Arms")).toContain("DuelistBaseIllustration.webp");
  });
});

describe("published 1.0 gems", () => {
  it("keeps the companion copy identical and only includes verified gem pages", () => {
    const web = readFileSync(new URL("../lib/poe2-launch-gems.json", import.meta.url), "utf8");
    const companion = readFileSync(
      new URL("../companion/shared/poe2-launch-gems.json", import.meta.url),
      "utf8"
    );
    expect(JSON.parse(companion)).toEqual(JSON.parse(web));
    expect(POE2_LAUNCH_GEMS.map((gem) => gem.name)).toEqual(
      expect.arrayContaining(["Shroud", "Bloodied Blade", "Conceal", "Volatile Shades", "Nightmare", "Seething Metal", "Liberator's Chariot"])
    );
    for (const unpublished of ["Slicing Winds", "Infiltrator"]) {
      expect(POE2_LAUNCH_GEMS.map((gem) => gem.name)).not.toContain(unpublished);
    }
    expect(POE2_LAUNCH_GEMS.find((gem) => gem.name === "Conceal")?.type).toBe("Support");
    expect(POE2_LAUNCH_GEMS.find((gem) => gem.name === "Bloodied Blade")?.weapon).toContain("Sword");
    const suggestions = launchSkillEntries();
    expect(new Set(suggestions.map((skill) => skill.en)).size).toBe(suggestions.length);
    expect(suggestions.find((skill) => skill.en === "Plague Bearer")?.pt).toBe("Plague Bearer");
  });
});
