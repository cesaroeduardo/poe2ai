import { describe, it, expect } from "vitest";
import { makePassiveSearchIndex, matchesPassive, passiveSearchTerms } from "../shared/passive-search";

describe("passive search", () => {
  it("matches effect words accent-insensitively, including common Portuguese keywords", () => {
    const index = makePassiveSearchIndex("Fan the Flames", ["12% increased Fire Damage"]);
    expect(matchesPassive(passiveSearchTerms("DANO de FOGO"), index)).toBe(true);
    expect(matchesPassive(passiveSearchTerms("Flames fire"), index)).toBe(true);
    expect(matchesPassive(passiveSearchTerms("Fire life"), index)).toBe(false);
    expect(matchesPassive(passiveSearchTerms(""), index)).toBe(false);
  });
});
