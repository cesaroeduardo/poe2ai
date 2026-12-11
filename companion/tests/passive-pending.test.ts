import { describe, expect, it } from "vitest";
import type { ImportedDotBuild } from "../shared/dotbuild";
import { allocatePassiveRoute, deallocatePassiveNode } from "../shared/passive-tree-edit";
import { applyPassiveNodeChange, applyPendingPassiveChanges, pendingPassiveDiff, shouldQueuePassiveChange, type PassiveNodeChange } from "../shared/passive-pending";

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

  it("queues clicks in test mode, and in direct mode only while a preview is open", () => {
    expect(shouldQueuePassiveChange(true, 0)).toBe(true);
    expect(shouldQueuePassiveChange(false, 0)).toBe(false);
    expect(shouldQueuePassiveChange(false, 3)).toBe(true);
  });

  it("direct mode applies one click straight to the build", () => {
    const next = applyPassiveNodeChange(build, 0, { nextNodes: [1, 2, 3, 9], added: [9], removed: [], mode: "all" });
    expect(next.passiveSpecs?.[0].nodes).toEqual([1, 2, 3, 9]);
  });

  it("accumulates paths and orphan removals across clicks, then applies them together", () => {
    // Class start S -> 1 -> 2 -> 3 -> 4 -> 5, with 6 hanging off 2.
    const links = [["S", "1"], ["1", "2"], ["2", "3"], ["3", "4"], ["4", "5"], ["2", "6"]].map(([a, b]) => ({ a, b }));
    const starters = new Set(["S"]);
    const saved = [1, 2, 3];
    const changes: PassiveNodeChange[] = [];
    let preview = saved;
    // Click far node 5: the whole path 4, 5 is added.
    const path = allocatePassiveRoute(preview, ["S", "1", "2", "3", "4", "5"], starters);
    changes.push({ nextNodes: path.nextNodes, added: path.addedNodes, removed: [], mode: "all" });
    preview = path.nextNodes;
    // Click 6 next to the preview, then click 2: 2 goes, and so do 3, 4, 5 and 6 which lose their link to the start.
    const six = allocatePassiveRoute(preview, ["2", "6"], starters);
    changes.push({ nextNodes: six.nextNodes, added: six.addedNodes, removed: [], mode: "all" });
    preview = six.nextNodes;
    const cut = deallocatePassiveNode(preview, 2, links, starters);
    changes.push({ nextNodes: cut.nextNodes, added: [], removed: cut.removedNodes, mode: "all" });
    preview = cut.nextNodes;
    expect(preview).toEqual([1]);
    expect(pendingPassiveDiff(saved, preview)).toEqual({ added: [], removed: [2, 3] });
    const applied = applyPendingPassiveChanges(build, 0, changes);
    expect(applied.passiveSpecs?.[0].nodes).toEqual([1]);
    expect(build.passiveSpecs?.[0].nodes).toEqual([1, 2, 3]);
  });
});
