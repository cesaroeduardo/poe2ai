import { describe, expect, it } from "vitest";
import { POE2_LAUNCH_GEMS, launchSkillEntries } from "../shared/poe2-launch-gems";
import { findPoe2Class, getPoe2PortraitUrl, POE2_CLASSES } from "../shared/poe2-classes";

describe("companion class and gem catalog", () => {
  it("offers Shadow and Duelist with the published ascendancies", () => {
    expect(POE2_CLASSES.some((entry) => entry.id === "Infiltrator")).toBe(false);
    expect(findPoe2Class("Infiltrator")?.ascendancies).toEqual(["Assassin", "Infiltrator"]);
    expect(findPoe2Class("Master-at-Arms")?.ascendancies).toContain("Master of Arms");

  });

  it.each([
    ["Duelist", undefined, "Duelist"],
    ["Duelist", "Knight", "Duelist"],
    ["Duelist", "Master of Arms", "Duelist"],
    ["Duelist", "Master at Arms", "Duelist"],
    [undefined, "Master-at-Arms", "Duelist"],
    ["Shadow", undefined, "Shadow"],
    ["Shadow", "Assassin", "Shadow"],
    ["Shadow", "Infiltrator", "Shadow"]
  ])("uses the published class portrait fallback for %s / %s", (className, ascendancy, name) => {
    expect(getPoe2PortraitUrl(className, ascendancy)).toBe(`https://cdn.poe2db.tw/image/Art/2DArt/BaseClassIllustrations/${name}BaseIllustration.webp`);
  });

  it("preserves verified new skills and distinguishes granted skills from gems", () => {
    const byName = new Map(POE2_LAUNCH_GEMS.map((gem) => [gem.name, gem]));
    expect(byName.get("Seething Metal")).toMatchObject({ className: "Duelist", tier: 4, persistent: true });
    expect(byName.get("Heavy Swing")).toMatchObject({ className: "Duelist", type: "Support" });
    expect(byName.get("Liberator's Chariot")).toMatchObject({ ascendancy: "Knight", grant: "ascendancy", requirements: { "13": { level: 52 } } });
    expect(byName.get("Kalguuran Standard")).toMatchObject({ ascendancy: "Knight", grant: "ascendancy" });
    expect(byName.get("Dart Traps")).toMatchObject({ className: "Shadow", ascendancy: "Infiltrator", grant: "ascendancy" });
    expect(byName.get("Sword Slash")).toMatchObject({ grant: "weapon" });
    expect(byName.get("Cyclone")?.requirements?.["1"]).toBeUndefined();
  });

  it("adds only gems that have a published page and keeps names unique", () => {
    expect(POE2_LAUNCH_GEMS.every((gem) => gem.source.startsWith("https://poe2db.tw/"))).toBe(true);
    expect(POE2_LAUNCH_GEMS.some((gem) => gem.name === "Slicing Winds")).toBe(false);
    expect(new Set(launchSkillEntries().map((skill) => skill.en)).size).toBe(launchSkillEntries().length);
  });
});
