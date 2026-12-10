import { describe, expect, it } from "vitest";
import { resolvePassiveTreeSource } from "../shared/passive-tree-source";

describe("resolving passive tree data", () => {
  it.each(["1_0", "1.0.0", "future", "toString"])(
    "does not open an old editable tree for explicit version %s",
    version => {
      expect(resolvePassiveTreeSource({ version, editable: true, className: "Ranger" }))
        .toEqual({ tag: null, unavailable: "version" });
    }
  );

  it.each(["Duelist", "Sombra", "Knight", "Master-at-Arms", "Assassin", "Infiltrator"])(
    "does not use legacy nodes for launch class or ascendancy %s",
    name => {
      expect(resolvePassiveTreeSource({ version: "0_5", editable: true, specAscendancy: name }))
        .toEqual({ tag: null, unavailable: "class" });
    }
  );

  it("checks the build-level version when the spec omits it", () => {
    expect(resolvePassiveTreeSource({ version: null, buildVersion: "1_0", editable: true }).tag).toBeNull();
    expect(resolvePassiveTreeSource({ version: "0_4", buildVersion: "1_0", editable: true }).tag).toBe("0.4.0");
  });

  it("keeps verified legacy tags and the versionless editor default", () => {
    expect(resolvePassiveTreeSource({ version: "0_4", editable: false }).tag).toBe("0.4.0");
    expect(resolvePassiveTreeSource({ version: "0_5", editable: true, className: "Witch" }).tag).toBe("0.5.2");
    expect(resolvePassiveTreeSource({ version: "0.5.1", editable: false }).tag).toBe("0.5.1");
    expect(resolvePassiveTreeSource({ editable: true }).tag).toBe("0.5.2");
    expect(resolvePassiveTreeSource({ editable: false }).tag).toBeNull();
  });
});
