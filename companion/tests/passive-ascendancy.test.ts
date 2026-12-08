import { describe, it, expect } from "vitest";
import { centerBuildAscendancy, findTreeClassStartIndex } from "../shared/passive-ascendancy";

describe("ascendancy placement", () => {
  const nodes = [{ id: "base", x: 2000, y: 100 }, { id: "a1", x: 15000, y: 5000, ascendancyId: "Monk2" },
    { id: "a2", x: 15400, y: 5100, ascendancyId: "Monk2" }, { id: "b", x: -12000, y: 1200, ascendancyId: "Monk3" }];
  const classes = [{ ascendancies: [{ id: "Monk2", name: "Invoker" }, { id: "Monk3", name: "Acolyte of Chayula" }] }];
  it("moves only the active branch to the center without changing its layout or node IDs", () => {
    const map = centerBuildAscendancy(nodes, classes, new Set(["a2"]), "Monk2", "Acolyte of Chayula");
    expect(map.nodes).toEqual([nodes[0], { ...nodes[1], x: -200, y: -50 }, { ...nodes[2], x: 200, y: 50 }]);
    expect(map.selected?.name).toBe("Invoker");
    expect(nodes[1].x).toBe(15000);
  });
  it("uses allocated nodes or build name for older exports, but not when the preset explicitly has no ascendancy", () => {
    expect(centerBuildAscendancy(nodes, classes, new Set(["b"])).selected?.id).toBe("Monk3");
    expect(centerBuildAscendancy(nodes, classes, new Set(), undefined, "Invoker").selected?.id).toBe("Monk2");
    expect(centerBuildAscendancy(nodes, classes, new Set(["b"]), "", "Invoker").branch).toHaveLength(0);
  });

  it("returns no class start when Shadow or Duelist are absent from the published tree", () => {
    const tree = [{ name: "Monk" }, { name: "Huntress" }];
    expect(findTreeClassStartIndex(tree, "Shadow")).toBe(-1);
    expect(findTreeClassStartIndex(tree, "Duelist")).toBe(-1);
    expect(findTreeClassStartIndex(tree, "Infiltrator")).toBe(-1);
    expect(findTreeClassStartIndex(tree, "Monk")).toBe(0);
    expect(findTreeClassStartIndex(undefined, "Shadow")).toBe(-1);
    expect(findTreeClassStartIndex([], "Duelist")).toBe(-1);
  });
});
