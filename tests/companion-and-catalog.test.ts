import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { parseCopiedItemText } from "@/lib/catalog/item-parser";
import { getCatalog, getCatalogAreaDetail } from "@/lib/catalog/store";
import { createMemoryCompanionStore } from "@/lib/companion/store";
import { env } from "@/lib/env";
import { handleMcpPost, type McpRuntime } from "@/lib/mcp/http";
import { createMemoryOauthStore } from "@/lib/mcp/oauth/store";
import { issueTokenSet } from "@/lib/mcp/oauth/tokens";
import type { PoeService } from "@/lib/poe/service";

const issuer = "http://localhost:3000";
const resource = `${issuer}/api/mcp`;

beforeAll(() => {
  process.env.ENCRYPTION_KEY = "test-encryption-key";
});

function createRuntime(companion = createMemoryCompanionStore()): McpRuntime {
  const poe = {
    getAccountSummary: async () => ({ connected: false }),
    listCharacters: async () => ({ characters: [] }),
    getCharacterEquipment: async () => ({ character: null }),
    prepareUpgradePath: async () => ({
      mode: "manual" as const,
      character: null,
      detectedProblems: [],
      upgradePriorities: [],
      marketQueriesSuggested: [],
      poeNinjaComparisonsSuggested: [],
      confidence: "low" as const,
      notes: []
    })
  };
  return {
    appUrl: issuer,
    poe: poe as unknown as PoeService,
    loadIdentity: async () => ({
      id: "user-1",
      email: "exile@example.com",
      emailVerified: true,
      displayName: "Exile"
    }),
    store: createMemoryOauthStore(),
    companion,
    limit: async () => ({ ok: true })
  };
}

async function callMcp(body: unknown, runtime: McpRuntime, authorization?: string) {
  const headers = new Headers({
    "content-type": "application/json",
    accept: "application/json, text/event-stream"
  });
  if (authorization) headers.set("authorization", authorization);
  return handleMcpPost(
    new Request(`${issuer}/api/mcp`, { method: "POST", headers, body: JSON.stringify(body) }),
    runtime
  );
}

async function issueUserToken(subject = "user-1") {
  const issued = await issueTokenSet({
    issuer,
    subject,
    audience: resource,
    clientId: "cid",
    scope: "luminarch:read openid email profile"
  });
  return issued.accessToken;
}

describe("guide catalog & server item parser", () => {
  it("loads the normalized Guia do Exilado catalog and resolves Clearfell (g1_2)", async () => {
    const catalog = await getCatalog();
    expect(catalog.areas.length).toBeGreaterThanOrEqual(75);
    expect(catalog.guideSteps.length).toBeGreaterThanOrEqual(80);
    expect(catalog.bonuses.length).toBeGreaterThanOrEqual(20);

    const byId = await getCatalogAreaDetail("g1_2");
    expect(byId?.area.nameEn).toBe("Clearfell");
    expect(byId?.area.act).toBe(1);
    expect(byId?.guideSteps.some((s) => s.stepId === "a1-05")).toBe(true);
    expect(byId?.bonuses.some((b) => b.title.includes("Cold Resistance"))).toBe(true);
    expect(byId?.nextSteps.length).toBeGreaterThan(0);

    const byName = await getCatalogAreaDetail("Clearfell");
    expect(byName?.area.id).toBe("g1_2");
  });

  it("parses Ctrl+Alt+C item text in English and Portuguese", () => {
    const enItem = `Item Class: Helmets
Rarity: Rare
Crackling Circlet
Phrecia Circlet
--------
Energy Shield: 88 (augmented)
--------
Requirements:
Level: 33
Int: 72
--------
Item Level: 45
--------
{ Prefix Modifier "Vigorous" (Tier: 3) — Life }
+52(50-59) to maximum Life
{ Suffix Modifier "of the Drake" (Tier: 4) — Fire, Resistance }
+27(24-29)% to Fire Resistance`;

    const enParsed = parseCopiedItemText(enItem, { slot: "Helm" });
    expect(enParsed.ok).toBe(true);
    if (enParsed.ok) {
      expect(enParsed.gameLang).toBe("en");
      expect(enParsed.advanced).toBe(true);
      expect(enParsed.gggItem.inventoryId).toBe("Helm");
      expect(enParsed.gggItem.frameType).toBe(2);
      expect(enParsed.gggItem.explicitMods).toContain("+52 to maximum Life");
      expect(enParsed.modDetails[0].tier).toBe(3);
    }

    const ptItem = `Classe do Item: Elmos
Raridade: Raro
Coroa Relampejante
Elmo de Ferro
--------
Armadura: 120 (aumentado)
--------
Requer: Nível 33, 45 For
--------
Nível do Item: 45
--------
{ Modificador de Prefixo "Vigoroso" (Nível: 2) — Vida }
+65(60-69) de Vida máxima
{ Modificador de Sufixo "da Chama" (Nível: 3) — Resistência }
+31(30-35)% de Resistência a Fogo`;

    const ptParsed = parseCopiedItemText(ptItem);
    expect(ptParsed.ok).toBe(true);
    if (ptParsed.ok) {
      expect(ptParsed.gameLang).toBe("pt");
      expect(ptParsed.advanced).toBe(true);
      expect(ptParsed.gggItem.frameType).toBe(2);
      expect(ptParsed.gggItem.explicitMods).toContain("+65 to maximum Life");
      expect(ptParsed.gggItem.explicitMods).toContain("+31% to Fire Resistance");
      expect(ptParsed.modDetails[0].tier).toBe(2);
    }
  });
});

describe("companion linking, revocation, sync idempotency, and MCP tools", () => {
  it("links via single-use code, syncs area idempotently, exposes context via MCP, and blocks after revoke", async () => {
    const store = createMemoryCompanionStore();
    const { code } = await store.createLinkCode("user-1");

    // Link succeeds once
    const linked = await store.consumeLinkCodeAndCreateDevice({
      code,
      deviceName: "Gaming-PC",
      appVersion: "0.1.0"
    });
    expect(linked).not.toBeNull();
    expect(linked?.userId).toBe("user-1");

    // Reusing the same single-use code fails
    const reused = await store.consumeLinkCodeAndCreateDevice({ code });
    expect(reused).toBeNull();

    // Authenticate device token
    const device = await store.authenticateDevice(linked!.deviceToken);
    expect(device?.deviceId).toBe(linked!.deviceId);

    // Sync area event twice with same opId -> first applied, second duplicate
    const opId = randomUUID();
    const batch = {
      deviceId: linked!.deviceId,
      appVersion: "0.1.0",
      ops: [
        {
          opId,
          entity: "area_event" as const,
          op: "append" as const,
          payload: {
            id: randomUUID(),
            areaId: "g1_2",
            areaLevel: 2,
            eventType: "area",
            occurredAt: new Date().toISOString()
          }
        }
      ]
    };

    const firstSync = await store.applySyncBatch({ device: device!, body: batch });
    expect(firstSync.results[0]).toEqual({ opId, result: "applied" });

    const secondSync = await store.applySyncBatch({ device: device!, body: batch });
    expect(secondSync.results[0]).toEqual({ opId, result: "duplicate" });

    // Call MCP tools as user-1
    const runtime = createRuntime(store);
    const accessToken = await issueUserToken("user-1");

    const ctxRes = await callMcp(
      { jsonrpc: "2.0", id: 10, method: "tools/call", params: { name: "get_companion_context", arguments: {} } },
      runtime,
      `Bearer ${accessToken}`
    );
    const ctxBody = await ctxRes.json();
    expect(ctxBody.result.isError).toBeUndefined();
    expect(ctxBody.result.structuredContent.area.id).toBe("g1_2");
    expect(ctxBody.result.structuredContent.area.nameEn).toBe("Clearfell");
    expect(ctxBody.result.structuredContent.guideSteps.length).toBeGreaterThan(0);
    expect(ctxBody.result.structuredContent.bonuses.length).toBeGreaterThan(0);
    expect(ctxBody.result.structuredContent.stale).toBe(false);

    const areaRes = await callMcp(
      {
        jsonrpc: "2.0",
        id: 11,
        method: "tools/call",
        params: { name: "get_catalog_area", arguments: { areaId: "Clearfell" } }
      },
      runtime,
      `Bearer ${accessToken}`
    );
    const areaBody = await areaRes.json();
    expect(areaBody.result.isError).toBeUndefined();
    expect(areaBody.result.structuredContent.area.id).toBe("g1_2");

    const itemRes = await callMcp(
      {
        jsonrpc: "2.0",
        id: 12,
        method: "tools/call",
        params: {
          name: "parse_item_text",
          arguments: {
            text: `Classe do Item: Anéis\nRaridade: Raro\nAnel da Tempestade\nAnel de Ferro\n--------\nNível do Item: 22\n--------\n{ Modificador de Prefixo "Saudável" (Nível: 4) — Vida }\n+42(40-49) de Vida máxima`
          }
        }
      },
      runtime,
      `Bearer ${accessToken}`
    );
    const itemBody = await itemRes.json();
    expect(itemBody.result.isError).toBeUndefined();
    expect(itemBody.result.structuredContent.gameLang).toBe("pt");
    expect(itemBody.result.structuredContent.gggItem.explicitMods).toContain("+42 to maximum Life");

    // Revoking device immediately invalidates its bearer token
    const revoked = await store.revokeDevice("user-1", linked!.deviceId);
    expect(revoked).toBe(true);
    const afterRevoke = await store.authenticateDevice(linked!.deviceToken);
    expect(afterRevoke).toBeNull();
  });

  it("supports optional manual mode toggle and exposes manual characters and gear via MCP", async () => {
    const prevFlag = process.env.ENABLE_MANUAL_COMPANION;
    const prevId = process.env.GGG_CLIENT_ID;
    const prevSecret = process.env.GGG_CLIENT_SECRET;
    try {
      delete process.env.ENABLE_MANUAL_COMPANION;
      delete process.env.GGG_CLIENT_ID;
      delete process.env.GGG_CLIENT_SECRET;
      expect(env.manualModeEnabled()).toBe(true);

      process.env.GGG_CLIENT_ID = "id";
      process.env.GGG_CLIENT_SECRET = "secret";
      expect(env.manualModeEnabled()).toBe(false);

      process.env.ENABLE_MANUAL_COMPANION = "true";
      expect(env.manualModeEnabled()).toBe(true);

      process.env.ENABLE_MANUAL_COMPANION = "false";
      expect(env.manualModeEnabled()).toBe(false);
    } finally {
      if (prevFlag === undefined) delete process.env.ENABLE_MANUAL_COMPANION;
      else process.env.ENABLE_MANUAL_COMPANION = prevFlag;
      if (prevId === undefined) delete process.env.GGG_CLIENT_ID;
      else process.env.GGG_CLIENT_ID = prevId;
      if (prevSecret === undefined) delete process.env.GGG_CLIENT_SECRET;
      else process.env.GGG_CLIENT_SECRET = prevSecret;
    }

    const store = createMemoryCompanionStore();
    const char = await store.upsertManualCharacter("user-1", {
      name: "ManualMonk",
      class: "Monk",
      ascendancy: "Invoker",
      level: 42,
      mainSkill: "Tempest Flurry",
      league: "Standard",
      isActive: true
    });

    const savedGear = await store.upsertManualGearSlot(
      "user-1",
      char.id,
      "Helm",
      `Item Class: Helmets\nRarity: Rare\nCrackling Circlet\nPhrecia Circlet\n--------\nItem Level: 45\n--------\n{ Prefix Modifier "Vigorous" (Tier: 3) — Life }\n+52(50-59) to maximum Life`
    );
    expect(savedGear.ok).toBe(true);

    const runtime = createRuntime(store);
    const accessToken = await issueUserToken("user-1");

    const listRes = await callMcp(
      { jsonrpc: "2.0", id: 20, method: "tools/call", params: { name: "list_companion_characters", arguments: {} } },
      runtime,
      `Bearer ${accessToken}`
    );
    const listBody = await listRes.json();
    expect(listBody.result.isError).toBeUndefined();
    expect(listBody.result.structuredContent.characters).toHaveLength(1);
    expect(listBody.result.structuredContent.characters[0].name).toBe("ManualMonk");

    const gearRes = await callMcp(
      {
        jsonrpc: "2.0",
        id: 21,
        method: "tools/call",
        params: { name: "get_companion_gear", arguments: { characterId: char.id } }
      },
      runtime,
      `Bearer ${accessToken}`
    );
    const gearBody = await gearRes.json();
    expect(gearBody.result.isError).toBeUndefined();
    expect(gearBody.result.structuredContent.character.equipment).toHaveLength(1);
    expect(gearBody.result.structuredContent.character.equipment[0].inventoryId).toBe("Helm");
    expect(gearBody.result.structuredContent.character.metadata.source).toBe("companion-manual");
  });
});
