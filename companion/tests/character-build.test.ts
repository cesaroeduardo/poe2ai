import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CompanionDatabase } from "../main/db";
import type { ImportedDotBuild } from "../shared/types";

const build = (name: string): ImportedDotBuild => ({
  name, className: null, ascendancy: null, level: null, mainSkill: null,
  skills: [], targetSlots: {}, notes: [], importedAt: "2026-12-05T00:00:00Z"
});

describe("builds por personagem", () => {
  it("persiste em separado e trocar ou remover uma build não afeta outro personagem", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "luminarch-builds-"));
    const filename = path.join(dir, "test.sqlite");
    let db = new CompanionDatabase(filename);
    try {
      const a = db.upsertCharacter({ name: "A", isActive: true });
      const b = db.upsertCharacter({ name: "B" });
      expect(db.setCharacterBuild(a.id, build("Build A"))).toBe(true);
      expect(db.setCharacterBuild(b.id, build("Build B"))).toBe(true);
      expect(db.setCharacterBuild("unknown", build("Invalid"))).toBe(false);
      db.close();
      db = new CompanionDatabase(filename);
      expect(db.getCharacterBuild(a.id)?.name).toBe("Build A");
      expect(db.getCharacterBuild(b.id)?.name).toBe("Build B");
      const outboxCount = db.countOutbox();
      expect(db.setCharacterBuild(a.id, build("Build A2"))).toBe(true);
      expect(db.setCharacterBuild(b.id, null)).toBe(true);
      expect(db.getCharacterBuild(a.id)?.name).toBe("Build A2");
      expect(db.getCharacterBuild(b.id)).toBeNull();
      expect(db.countOutbox()).toBe(outboxCount);
    } finally {
      db.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("preserva a build antiga até ser vinculada explicitamente, sem sobrescrever outra", () => {
    const db = new CompanionDatabase(":memory:");
    try {
      const a = db.upsertCharacter({ name: "A", isActive: true });
      const b = db.upsertCharacter({ name: "B" });
      db.setMeta("imported_build", JSON.stringify(build("Anterior")));
      expect(db.hasUnassignedBuild()).toBe(true);
      expect(db.getCharacterBuild(a.id)).toBeNull();
      expect(db.setCharacterBuild(a.id, build("Nova"))).toBe(true);
      expect(db.assignUnassignedBuild(a.id)).toBe(false);
      expect(db.hasUnassignedBuild()).toBe(true);
      expect(db.assignUnassignedBuild(b.id)).toBe(true);
      expect(db.getCharacterBuild(a.id)?.name).toBe("Nova");
      expect(db.getCharacterBuild(b.id)?.name).toBe("Anterior");
      expect(db.hasUnassignedBuild()).toBe(false);
    } finally {
      db.close();
    }
  });
});
