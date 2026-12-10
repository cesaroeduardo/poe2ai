import { describe, expect, it } from "vitest";
import { CompanionDatabase } from "../main/db";
import { encodePob2ShareCode } from "../main/pob2-exporter";
import { importPob2Source } from "../main/pob2-importer";
import { analyzeBuild, maxPassivesForLevel, requiredLevelForPassives } from "../shared/build-validation";
import {
  createEmptyBuild,
  exportBuildToJson,
  parseDotBuildText
} from "../shared/dotbuild";

describe("criador e editor de builds", () => {
  it("cria build vazia válida e faz round-trip completo em JSON (.build)", () => {
    const created = createEmptyBuild({
      name: "Arc Deadeye",
      className: "Ranger",
      ascendancy: "Deadeye",
      level: 45,
      treeVersion: "0_5",
      notes: ["Focar em resistências no Ato 2"]
    });
    created.passiveSpecs![0].nodes = [101, 102, 103];
    created.skillSets![0].groups = [
      {
        label: "Arc",
        enabled: true,
        mainActiveSkill: true,
        gems: [
          { name: "Arc", level: 10, quality: 10, enabled: true },
          { name: "Controlled Destruction", level: 10, quality: 0, enabled: true }
        ]
      }
    ];
    created.targetSlots.Weapon = {
      slot: "Weapon",
      name: "Dualstring Bow",
      base: "Dualstring Bow",
      keyStats: ["+2 to Level of all Projectile Skills", "+40 to Spirit"],
      modKinds: ["explicit", "explicit"]
    };

    const json = exportBuildToJson(created);
    const parsed = parseDotBuildText(json, "fallback");

    expect(parsed.name).toBe("Arc Deadeye");
    expect(parsed.className).toBe("Ranger");
    expect(parsed.ascendancy).toBe("Deadeye");
    expect(parsed.level).toBe(45);
    expect(parsed.mainSkill).toBe("Arc");
    expect(parsed.passiveSpecs?.[0].nodes).toEqual([101, 102, 103]);
    expect(parsed.skillSets?.[0].groups[0].gems).toHaveLength(2);
    expect(parsed.targetSlots.Weapon?.keyStats).toEqual([
      "+2 to Level of all Projectile Skills",
      "+40 to Spirit"
    ]);
    expect(parsed.notes).toEqual(["Focar em resistências no Ato 2"]);
  });

  it("exporta código compartilhável PoB2 e reimporta corretamente", async () => {
    const created = createEmptyBuild({
      name: "Lightning Arrow",
      className: "Ranger",
      ascendancy: "Deadeye",
      level: 72
    });
    created.passiveSpecs![0].nodes = [11, 22, 33];
    created.skillSets![0].groups = [
      {
        label: "Lightning Arrow",
        enabled: true,
        mainActiveSkill: true,
        gems: [{ name: "Lightning Arrow", level: 16, quality: 20, enabled: true }]
      }
    ];

    const code = encodePob2ShareCode(created);
    const reimported = await importPob2Source(code);

    expect(reimported.className).toBe("Ranger");
    expect(reimported.ascendancy).toBe("Deadeye");
    expect(reimported.level).toBe(72);
    expect(reimported.passiveSpecs?.[0].nodes).toEqual([11, 22, 33]);
    expect(reimported.skillSets?.[0].groups[0].gems[0].name).toBe("Lightning Arrow");
  });

  it("valida limites de passivas, requisitos de gema e Espírito", () => {
    const build = createEmptyBuild({ className: "Ranger", level: 1 });
    build.passiveSpecs![0].nodes = Array.from({ length: 30 }, (_, i) => i + 1);
    build.skillSets![0].groups = [
      {
        label: "Arc",
        enabled: true,
        gems: [{ name: "Arc", level: 10, enabled: true }]
      }
    ];

    const metrics = analyzeBuild(build, {
      lookupGem: () => ({ level: 30, int: 80, persistent: false })
    });

    expect(maxPassivesForLevel(1)).toBe(24);
    expect(requiredLevelForPassives(30)).toBe(7);
    expect(metrics.warnings.some((w) => w.id === "passives-over-level")).toBe(true);
    expect(metrics.warnings.some((w) => w.id === "gem-lvl-Arc")).toBe(true);
    expect(metrics.warnings.some((w) => w.id === "gem-int-Arc")).toBe(true);
  });

  it("salva, lista, duplica e exclui builds na biblioteca local saved_builds", () => {
    const db = new CompanionDatabase(":memory:");
    try {
      const b = createEmptyBuild({ name: "Minha Deadeye", className: "Ranger", ascendancy: "Deadeye", level: 20 });
      const saved = db.saveBuildToLibrary(b);
      expect(saved.name).toBe("Minha Deadeye");
      expect(db.listSavedBuilds()).toHaveLength(1);

      const copy = db.duplicateSavedBuild(saved.id);
      expect(copy).not.toBeNull();
      expect(copy?.name).toBe("Minha Deadeye (cópia)");
      expect(db.listSavedBuilds()).toHaveLength(2);

      expect(db.deleteSavedBuild(saved.id)).toBe(true);
      expect(db.listSavedBuilds()).toHaveLength(1);
    } finally {
      db.close();
    }
  });
});
