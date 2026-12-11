import { describe, expect, it } from "vitest";
import { DEFAULT_TREE_VERSION, resolvePassiveTreeSource, TREE_1_0_REF } from "../shared/passive-tree-source";

describe("resolving passive tree data", () => {
  it.each(["future", "toString", "0_6", "1.1.0"])(
    "does not open an unrelated tree for explicit version %s",
    version => {
      expect(resolvePassiveTreeSource({ version, editable: true, className: "Ranger" }))
        .toEqual({ tag: null, unavailable: "version" });
    }
  );

  it.each(["1_0", "1.0", "1.0.0"])("opens the pinned official 1.0 export for %s", version => {
    expect(resolvePassiveTreeSource({ version, editable: false, className: "Ranger" }))
      .toEqual({ tag: TREE_1_0_REF, unavailable: null });
  });

  it.each(["Duelist", "Sombra", "Knight", "Master-at-Arms", "Master of Arms", "Assassin", "Infiltrator"])(
    "shows the 1.0 tree instead of legacy placeholder nodes for launch class or ascendancy %s",
    name => {
      expect(resolvePassiveTreeSource({ version: "0_5", editable: true, specAscendancy: name }))
        .toEqual({ tag: TREE_1_0_REF, unavailable: null });
      expect(resolvePassiveTreeSource({ version: "0_4", editable: false, className: name }))
        .toEqual({ tag: TREE_1_0_REF, unavailable: null });
      expect(resolvePassiveTreeSource({ version: null, buildVersion: "0_5", editable: true, className: name }).tag)
        .toBe(TREE_1_0_REF);
      // Imported read-only builds without any version.
      expect(resolvePassiveTreeSource({ version: null, editable: false, ascendancy: name }).tag).toBe(TREE_1_0_REF);
    }
  );

  it("opens the Shadow Infiltrator build saved with the old 0_5 default", () => {
    expect(resolvePassiveTreeSource({
      version: "0_5", buildVersion: "0_5", editable: true,
      className: "Shadow", ascendancy: "Infiltrator", specAscendancy: "Infiltrator"
    })).toEqual({ tag: TREE_1_0_REF, unavailable: null });
  });

  it("still reports an unknown explicit version for launch classes", () => {
    expect(resolvePassiveTreeSource({ version: "0_6", editable: true, className: "Shadow" }))
      .toEqual({ tag: null, unavailable: "class" });
  });

  it.each(["Duelist", "Shadow", "Knight", "Master at Arms", "Assassin", "Infiltrator"])(
    "opens the 1.0 tree for launch class or ascendancy %s",
    name => {
      expect(resolvePassiveTreeSource({ version: "1_0", editable: true, className: name }))
        .toEqual({ tag: TREE_1_0_REF, unavailable: null });
      expect(resolvePassiveTreeSource({ editable: true, ascendancy: name }).tag).toBe(TREE_1_0_REF);
    }
  );

  it("checks the build-level version when the spec omits it", () => {
    expect(resolvePassiveTreeSource({ version: null, buildVersion: "1_0", editable: true }).tag).toBe(TREE_1_0_REF);
    expect(resolvePassiveTreeSource({ version: "0_4", buildVersion: "1_0", editable: true }).tag).toBe("0.4.0");
  });

  it("keeps legacy builds on their tags and defaults editable trees to 1.0", () => {
    expect(DEFAULT_TREE_VERSION).toBe("1_0");
    expect(resolvePassiveTreeSource({ version: "0_4", editable: false }).tag).toBe("0.4.0");
    expect(resolvePassiveTreeSource({ version: "0_5", editable: true, className: "Witch" }).tag).toBe("0.5.2");
    expect(resolvePassiveTreeSource({ version: "0.5.1", editable: false }).tag).toBe("0.5.1");
    expect(resolvePassiveTreeSource({ editable: true }).tag).toBe(TREE_1_0_REF);
    expect(resolvePassiveTreeSource({ editable: false }).tag).toBeNull();
  });
});
