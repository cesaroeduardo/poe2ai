import { describe, expect, it } from "vitest";
import { buildPassiveRoutes } from "../shared/passive-route";

describe("shortest passive route", () => {
  it("starts at the closest allocated passive and counts the clicked node", () => {
    const nodes = ["root", "junction", "near", "target", "detour"].map(id => ({ id, cost: 1 as const }));
    const next = buildPassiveRoutes(nodes, [
      { a: "root", b: "junction", segment: "one" }, { a: "junction", b: "near", segment: "two" },
      { a: "near", b: "target", segment: "three" }, { a: "root", b: "detour", segment: "four" },
      { a: "detour", b: "target", segment: "five" }
    ], ["root", "junction", "near"]);
    expect(next("target")).toEqual({ points: 1, nodes: ["near", "target"], segments: ["three"] });
    expect(next("root")).toEqual({ points: 0, nodes: ["root"], segments: [] });
  });

  it("prefers less spent points over fewer edges, and cannot cross disconnected branches", () => {
    const next = buildPassiveRoutes([
      { id: "start", cost: 0 }, { id: "paid", cost: 1 }, { id: "freeA", cost: 0 },
      { id: "freeB", cost: 0 }, { id: "target", cost: 1 }, { id: "other-branch", cost: 1 }
    ], [
      { a: "start", b: "paid", segment: "0" }, { a: "paid", b: "target", segment: "1" },
      { a: "freeA", b: "start", segment: "2" }, { a: "freeA", b: "freeB", segment: "3" },
      { a: "freeB", b: "target", segment: "4" }, { a: "freeB", b: "decorative", segment: "5" }
    ], ["start"]);
    expect(next("target")).toEqual({ points: 1, nodes: ["start", "freeA", "freeB", "target"], segments: ["2", "3", "4"] });
    expect(next("other-branch")).toBeNull();
    expect(next("decorative")).toBeNull();
  });
});
