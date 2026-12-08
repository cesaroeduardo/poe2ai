import { describe, expect, it } from "vitest";
import { POE2_LAUNCH_GEMS, launchSkillEntries } from "../shared/poe2-launch-gems";
import { findPoe2Class, getPoe2PortraitUrl, POE2_CLASSES } from "../shared/poe2-classes";

describe("companion class and gem catalog", () => {
  it("offers Shadow and Duelist with the published ascendancies", () => {
    expect(POE2_CLASSES.some((entry) => entry.id === "Infiltrator")).toBe(false);
    expect(findPoe2Class("Infiltrator")?.ascendancies).toEqual(["Assassin", "Infiltrator"]);
    expect(findPoe2Class("Master-at-Arms")?.ascendancies).toContain("Master of Arms");
    expect(getPoe2PortraitUrl("Duelist")?.endsWith("DuelistBaseIllustration.webp")).toBe(true);
    expect(getPoe2PortraitUrl("Shadow", "Infiltrator")?.endsWith("ShadowBaseIllustration.webp")).toBe(true);
  });

  it("adds only gems that have a published page and keeps names unique", () => {
    expect(POE2_LAUNCH_GEMS.every((gem) => gem.source.startsWith("https://poe2db.tw/"))).toBe(true);
    expect(POE2_LAUNCH_GEMS.some((gem) => gem.name === "Slicing Winds")).toBe(false);
    expect(new Set(launchSkillEntries().map((skill) => skill.en)).size).toBe(launchSkillEntries().length);
  });
});
