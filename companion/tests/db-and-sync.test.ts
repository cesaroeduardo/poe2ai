import { describe, expect, it } from "vitest";
import { CompanionDatabase } from "../main/db";
import { DeviceSecretStore } from "../main/secret-store";
import { SyncEngine } from "../main/sync-engine";
import { parseCompanionItem } from "../shared/item-adapter";

describe("CompanionDatabase & SyncEngine", () => {
  it("records area events atomically with outbox and resolves cached area names", () => {
    const db = new CompanionDatabase(":memory:");
    db.seedAreasIfEmpty("35a78c9", [
      { areaId: "g1_2", act: 1, nameEn: "Clearfell", namePt: "Clearfell", town: false }
    ]);

    db.recordAreaEvent({
      areaId: "g1_2",
      areaLevel: 2,
      eventType: "area",
      occurredAt: "2026-12-03T21:40:12.000Z"
    });

    expect(db.countOutbox()).toBe(1);
    const lastArea = db.getLastArea();
    expect(lastArea?.areaId).toBe("g1_2");
    expect(lastArea?.act).toBe(1);
    expect(lastArea?.nameEn).toBe("Clearfell");
    db.close();
  });

  it("keeps ops in outbox when offline, then clears on applied/duplicate, and stops on 401 revoked", async () => {
    const db = new CompanionDatabase(":memory:");
    const secrets = new DeviceSecretStore(db);
    secrets.saveDeviceToken("lum_dev_test_token");
    db.setMeta("device_id", "11111111-1111-4111-8111-111111111111");

    const { opId } = db.recordAreaEvent({
      areaId: "g1_2",
      areaLevel: 2,
      eventType: "area"
    });
    expect(opId).toBeTruthy();

    // 1. Offline failure: op stays queued with attempts incremented and nextRetryAt scheduled
    const offlineEngine = new SyncEngine(
      db,
      secrets,
      "0.1.0",
      () => undefined,
      async () => {
        throw new Error("Network offline");
      }
    );
    const offlineRes = await offlineEngine.syncNow();
    expect(offlineRes.ok).toBe(false);
    expect(db.countOutbox()).toBe(1);
    expect(db.getOutboxBatch()[0].attempts).toBe(1);
    expect(offlineEngine.getState().nextRetryAt).toBeTruthy();
    offlineEngine.stop();

    // 2. Online recovery: applied removes from outbox
    const onlineEngine = new SyncEngine(
      db,
      secrets,
      "0.1.0",
      () => undefined,
      async () =>
        new Response(
          JSON.stringify({
            results: [{ opId, result: "applied" }],
            changes: { characters: [], gear: [], bonusProgress: [] },
            nextCursor: "2026-12-04T12:00:00.000Z",
            catalogVersion: "35a78c9"
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
    );
    const okRes = await onlineEngine.syncNow();
    expect(okRes.ok).toBe(true);
    expect(db.countOutbox()).toBe(0);
    onlineEngine.stop();

    // 3. Revoked device (401): marks state.revoked = true
    db.recordAreaEvent({ areaId: "g1_4", areaLevel: 3, eventType: "area" });
    const revokedEngine = new SyncEngine(
      db,
      secrets,
      "0.1.0",
      () => undefined,
      async () => new Response(JSON.stringify({ error: "revoked" }), { status: 401 })
    );
    const revRes = await revokedEngine.syncNow();
    expect(revRes.ok).toBe(false);
    expect(revokedEngine.getState().revoked).toBe(true);
    expect(db.countOutbox()).toBe(1);
    revokedEngine.stop();

    db.close();
  });

  it("saves character and gear slot to SQLite and resolves server conflicts by keeping losing notice", async () => {
    const db = new CompanionDatabase(":memory:");
    const secrets = new DeviceSecretStore(db);
    secrets.saveDeviceToken("lum_dev_test_token");
    db.setMeta("device_id", "11111111-1111-4111-8111-111111111111");

    const char = db.upsertCharacter({ name: "MeuMonk", class: "Monk", level: 42, mainSkill: "Tempest Flurry" });
    const item = parseCompanionItem(`Item Class: Helmets
Rarity: Rare
Crackling Circlet
Phrecia Circlet
--------
Energy Shield: 88 (augmented)
--------
Item Level: 45
--------
{ Prefix Modifier "Vigorous" (Tier: 3) — Life }
+52(50-59) to maximum Life`);
    expect(item).not.toBeNull();
    db.saveGearSlot({ characterId: char.id, slot: "Helm", item: item! });

    const batch = db.getOutboxBatch();
    expect(batch.length).toBe(2);

    const engine = new SyncEngine(
      db,
      secrets,
      "0.1.0",
      () => undefined,
      async () =>
        new Response(
          JSON.stringify({
            results: [
              { opId: batch[0].opId, result: "applied" },
              {
                opId: batch[1].opId,
                result: "conflict",
                server: {
                  revision: 4,
                  payload: {
                    id: batch[1].entityId,
                    characterId: char.id,
                    slot: "Helm",
                    rawText: "server-raw",
                    parsed: {},
                    revision: 4,
                    updatedAt: "2026-12-04T12:00:00.000Z"
                  }
                }
              }
            ],
            changes: { characters: [], gear: [], bonusProgress: [] },
            nextCursor: "2026-12-04T12:00:01.000Z"
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
    );

    const res = await engine.syncNow();
    expect(res.ok).toBe(true);
    expect(db.countOutbox()).toBe(0);
    expect(engine.getState().conflicts).toHaveLength(1);
    expect(engine.getState().conflicts[0].entity).toBe("gear");
    engine.stop();
    db.close();
  });
});
