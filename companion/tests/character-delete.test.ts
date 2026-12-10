import { describe, expect, it } from "vitest";
import { CompanionDatabase } from "../main/db";

describe("exclusão de personagem", () => {
  it("remove somente o personagem selecionado e gera tombstone para sincronização", () => {
    const db = new CompanionDatabase(":memory:");
    try {
      const retired = db.upsertCharacter({ name: "Arquivado" });
      const live = db.upsertCharacter({ name: "Ativo" });
      const edit = db.upsertCharacter({ id: retired.id, name: "Arquivado", isActive: false });
      expect(db.deleteCharacter(retired.id)).toBe(true);
      expect(db.deleteCharacter(retired.id)).toBe(false);
      expect(db.getActiveCharacter()?.id).toBe(live.id);
      expect(db.listCharacters().map((character) => character.id)).toEqual([live.id]);
      expect(db.getOutboxBatch().filter((entry) => entry.op === "delete"))
        .toEqual([expect.objectContaining({ entity: "character", entityId: retired.id, baseRevision: edit.revision })]);
    } finally {
      db.close();
    }
  });

  it("ativa outro personagem, sincroniza a troca depois da remoção e permite a lista vazia", () => {
    const db = new CompanionDatabase(":memory:");
    try {
      const fallback = db.upsertCharacter({ name: "Outro" });
      const live = db.upsertCharacter({ name: "Ativo" });
      expect(db.deleteCharacter(live.id)).toBe(true);
      expect(db.getActiveCharacter()?.id).toBe(fallback.id);
      expect(db.getOutboxBatch().slice(-2)).toEqual([
        expect.objectContaining({ entity: "character", entityId: live.id, op: "delete" }),
        expect.objectContaining({ entity: "character", entityId: fallback.id, op: "upsert" })
      ]);
      expect(db.deleteCharacter(fallback.id)).toBe(true);
      expect(db.getActiveCharacter()).toBeNull();
      expect(db.listCharacters()).toEqual([]);
    } finally {
      db.close();
    }
  });
});
