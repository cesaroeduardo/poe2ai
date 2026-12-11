import { describe, expect, it } from "vitest";
import type { ImportedDotBuild } from "../shared/dotbuild";
import { applyPendingPassiveChanges, pendingPassiveDiff, type PassiveNodeChange } from "../shared/passive-pending";

const build = {
  name: "Teste", className: "Shadow", ascendancy: "Infiltrator", level: 10, levelFromPassives: false,
  treeVersion: "1_0", passiveSpecs: [{ title: "Principal", version: "1_0", nodes: [1, 2, 3] }],
  weaponSetSpecs: { 0: { set1: [3], set2: [] } }
} as unknown as ImportedDotBuild;

describe("pending passive allocations", () => {
  it("reports additions and removals against the saved tree", () => {
    expect(pendingPassiveDiff([1, 2, 3], [1, 3, 4, 5])).toEqual({ added: [4, 5], removed: [2] });
    expect(pendingPassiveDiff([1, 2], [2, 1])).toEqual({ added: [], removed: [] });
  });

  it("applies queued clicks in order as one build update", () => {
    const changes: PassiveNodeChange[] = [
      { nextNodes: [1, 2, 3, 4, 5], added: [4, 5], removed: [], mode: "set2" },
      { nextNodes: [1, 2, 4, 5], added: [], removed: [3], mode: "all" }
    ];
    const next = applyPendingPassiveChanges(build, 0, changes);
    expect(next.passiveSpecs?.[0].nodes).toEqual([1, 2, 4, 5]);
    expect(next.weaponSetSpecs?.[0]).toEqual({ set1: [], set2: [4, 5] });
    expect(next.level).toBe(10);
    expect(build.passiveSpecs?.[0].nodes).toEqual([1, 2, 3]);
  });

  it("leaves the build untouched when nothing is queued", () => {
    expect(applyPendingPassiveChanges(build, 0, [])).toBe(build);
  });
});
