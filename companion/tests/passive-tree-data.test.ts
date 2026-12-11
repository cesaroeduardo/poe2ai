import { describe, expect, it } from "vitest";
import { treeEdgesFromNodes, variantEffectLabels } from "../shared/passive-tree-data";

describe("1.0 passive tree export format", () => {
  it("builds edges from node out lists and keeps orbit arcs from connections first", () => {
    const edges = treeEdgesFromNodes([
      { id: "1", out: ["2", "3"], connections: [{ to: "2", orbitX: 10, orbitY: -5 }] },
      { id: "2", out: [] },
      { id: "3" }
    ]);
    expect(edges[0]).toEqual({ from: "1", to: "2", orbitX: 10, orbitY: -5 });
    expect(edges.slice(1)).toEqual([{ from: "1", to: "2" }, { from: "1", to: "3" }]);
  });

  it("lists multi-choice variant effects as readable options", () => {
    expect(variantEffectLabels({
      variantEffects: [
        { effect: 1, stats: ["15% more Damage while a single Rare or Unique enemy is in your [Presence]"] },
        { effect: 2, grantedSkill: { name: "", typeLine: "Maraketh Standard" } },
        { effect: 3 }
      ]
    })).toEqual([
      "15% more Damage while a single Rare or Unique enemy is in your Presence",
      "Concede Maraketh Standard"
    ]);
    expect(variantEffectLabels({})).toEqual([]);
  });
});
