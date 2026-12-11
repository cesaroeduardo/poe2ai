import { describe, expect, it } from "vitest";
import { DEFAULT_OVERVIEW_LAYOUT, MIN_SKILLS_SHARE, clampOverview, overviewRows, parseOverviewLayout } from "../shared/build-overview-layout";

describe("build overview layout", () => {
  it("falls back to the default layout for missing or broken data", () => {
    expect(parseOverviewLayout(null)).toEqual(DEFAULT_OVERVIEW_LAYOUT);
    expect(parseOverviewLayout("{not json")).toEqual(DEFAULT_OVERVIEW_LAYOUT);
    expect(parseOverviewLayout("[1,2]")).toEqual(DEFAULT_OVERVIEW_LAYOUT);
  });

  it("keeps stored sizes inside their limits", () => {
    const layout = parseOverviewLayout(JSON.stringify({ left: 95, gear: 3, notesSize: 30, notes: true, maximized: "tree" }));
    expect(layout).toEqual({ left: 70, gear: 20, notesSize: 30, notes: true, maximized: "tree" });
    expect(clampOverview("left", Number.NaN)).toBe(DEFAULT_OVERVIEW_LAYOUT.left);
    expect(parseOverviewLayout(JSON.stringify({ maximized: "notes", notes: false })).maximized).toBeNull();
    expect(parseOverviewLayout(JSON.stringify({ maximized: "comparador" })).maximized).toBeNull();
  });

  it("keeps gear auto-sized unless a manual size was explicitly saved", () => {
    expect(parseOverviewLayout('{"gear":65}').gearManual).toBeUndefined();
    expect(parseOverviewLayout('{"gear":65,"gearManual":true}')).toMatchObject({ gear: 65, gearManual: true });
    expect(parseOverviewLayout('{"gear":50,"gearManual":false}').gearManual).toBe(false);
  });

  it("splits the left column between gear, skills and optional notes", () => {
    expect(overviewRows({ ...DEFAULT_OVERVIEW_LAYOUT, gear: 50 })).toEqual({ gear: 50, skills: 50, notes: 0 });
    const withNotes = overviewRows({ ...DEFAULT_OVERVIEW_LAYOUT, gear: 80, notes: true, notesSize: 30 });
    expect(withNotes.skills).toBe(MIN_SKILLS_SHARE);
    expect(withNotes.gear + withNotes.skills + withNotes.notes).toBe(100);
  });
});
