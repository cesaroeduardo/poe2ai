import { describe, expect, it } from "vitest";
import { searchCraftBases } from "../shared/craft-bases";

describe("Craft base search", () => {
  it("finds the same base in English or unaccented Portuguese", () => {
    expect(searchCraftBases("Dualstring Bow")[0]).toMatchObject({ name: "Dualstring Bow", category: "weapon" });
    expect(searchCraftBases("anel da fenda")[0]).toMatchObject({ name: "Breach Ring", category: "jewellery" });
    expect(searchCraftBases("botas")[0].category).toBe("boots");
  });
  it("recognizes equipment without a model and omits currency", () => {
    expect(searchCraftBases("Broadhead Quiver")[0]).toMatchObject({ category: null });
    expect(searchCraftBases("Exalted Orb")).toEqual([]);
  });
  it("limits suggestions and returns no result for nonsense", () => {
    expect(searchCraftBases("", 3)).toHaveLength(3);
    expect(searchCraftBases("notabasedoesnotexist12345")).toEqual([]);
  });
});
