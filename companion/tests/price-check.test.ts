import { describe, expect, it } from "vitest";
import { parseRateLimitHeader, TradeRateLimiter } from "../main/trade-rate-limiter";
import { buildTradeStatIndex, resolveTradeStatId } from "../main/trade-stats";
import {
  applyPriceCheckPreset,
  buildTrade2QueryPayload,
  createFiltersFromItem
} from "../shared/price-check";
import type { CompanionCopiedItem } from "../shared/types";

function sampleRareBow(): CompanionCopiedItem {
  return {
    rawText: "",
    gameLang: "en",
    advanced: true,
    name: "Storm Volley",
    base: "Dualstring Bow",
    itemClass: "Bows",
    rarity: "Rare",
    itemLevel: 82,
    corrupted: false,
    parsed: {
      quality: 20,
      sockets: 2,
      properties: [
        { label: "Physical Damage", value: "100-200" },
        { label: "Critical Hit Chance", value: "8.5%" },
        { label: "Attacks per Second", value: "1.5" }
      ]
    },
    gggItem: {},
    modDetails: [
      { kind: "explicit", origin: "prefix", tier: 1, text: "+100 to maximum Life" },
      { kind: "explicit", origin: "suffix", tier: 2, text: "+40% to Fire Resistance" },
      { kind: "explicit", origin: "suffix", tier: 1, text: "20% reduced Attribute Requirements" }
    ],
    untranslatedLines: [],
    assignedSlot: "Weapon",
    capturedAt: "2026-12-10T00:00:00Z"
  };
}

describe("TradeRateLimiter (GGG Trade2)", () => {
  it("interpreta headers X-Rate-Limit-Ip e aplica margem proativa", async () => {
    let clock = 10_000;
    const waits: number[] = [];
    const limiter = new TradeRateLimiter({
      now: () => clock,
      sleep: async (ms) => {
        waits.push(ms);
        clock += ms;
      },
      maxAutoWaitMs: 3_000
    });

    const headers = new Headers({
      "x-rate-limit-ip": "5:10:60,15:60:120",
      "x-rate-limit-ip-state": "4:10:0,4:60:0"
    });
    expect(parseRateLimitHeader(headers.get("x-rate-limit-ip"), headers.get("x-rate-limit-ip-state"))).toHaveLength(2);

    limiter.recordResponse("search", headers, 200);
    const status = limiter.getStatus("search");
    expect(status.remaining).toBe(1);
    expect(status.limit).toBe(5);
    expect(status.waitSeconds).toBeGreaterThan(0);

    // Next call sees waitMs > maxAutoWaitMs (10s > 3s) and fails fast with clear countdown
    await expect(limiter.schedule("search", async () => "ok")).rejects.toThrow(/Aguarde \d+s/);
    expect(waits).toHaveLength(0);
  });

  it("respeita Retry-After em 429 e libera após o cooldown", async () => {
    let clock = 50_000;
    const limiter = new TradeRateLimiter({
      now: () => clock,
      sleep: async () => {},
      maxAutoWaitMs: 2_000
    });

    limiter.recordResponse("search", new Headers({ "retry-after": "15" }), 429);
    expect(limiter.getStatus("search").waitSeconds).toBe(15);
    await expect(limiter.schedule("search", async () => "x")).rejects.toThrow(/15s/);

    clock += 16_000;
    const result = await limiter.schedule("search", async () => "liberado");
    expect(result).toBe("liberado");
  });
});

describe("filtros de Price Check e query builder PoE 2", () => {
  const statIndex = buildTradeStatIndex([
    {
      label: "Explicit",
      entries: [
        { id: "explicit.stat_life", text: "+# to maximum Life", type: "explicit" },
        { id: "explicit.stat_fire", text: "+#% to Fire Resistance", type: "explicit" },
        { id: "explicit.stat_attr_req", text: "#% reduced Attribute Requirements", type: "explicit" }
      ]
    }
  ]);

  it("resolve stat IDs normalizando valores numéricos", () => {
    expect(resolveTradeStatId(statIndex, "+84 to maximum Life", "explicit")).toBe("explicit.stat_life");
    expect(resolveTradeStatId(statIndex, "+38% to Fire Resistance", "explicit")).toBe("explicit.stat_fire");
  });

  it("aplica presets estilo PoE Overlay (Base de Craft e Amplo -10%) respeitando direção de roll", () => {
    const item = sampleRareBow();
    const filters = createFiltersFromItem(item, "broad-10");

    expect(filters.rarity).toBe("rare");
    expect(filters.mods[0].min).toBe(90); // 100 * 0.9
    expect(filters.mods[1].min).toBe(36); // 40 * 0.9
    // Lower-is-better mod uses max instead of min
    expect(filters.mods[2].max).toBe(22);

    const craftBase = applyPriceCheckPreset(filters, "crafting-base", item.itemLevel);
    expect(craftBase.rarity).toBe("rare"); // PoE 2 preserves rarity
    expect(craftBase.ilvl.enabled).toBe(true);
    expect(craftBase.ilvl.min).toBe(82);
    expect(craftBase.mods.every((m) => !m.enabled)).toBe(true);
  });

  it("monta payload oficial do Trade2 com stats, equipment_filters, misc_filters e trade_filters", () => {
    const item = sampleRareBow();
    const filters = createFiltersFromItem(item, "broad-10");
    filters.status = "securable";
    filters.currency = "divine";
    filters.indexed = "1day";
    filters.pdps.enabled = true;

    const { payload, unresolvedMods } = buildTrade2QueryPayload(filters, (text, kind) =>
      resolveTradeStatId(statIndex, text, kind)
    );

    expect(unresolvedMods).toHaveLength(0);
    const q = payload.query as Record<string, unknown>;
    expect(q.status).toEqual({ option: "securable" });
    expect(q.type).toBe("Dualstring Bow");
    expect(q.stats).toEqual([
      {
        type: "and",
        filters: [
          { id: "explicit.stat_life", value: { min: 90 }, disabled: false },
          { id: "explicit.stat_fire", value: { min: 36 }, disabled: false },
          { id: "explicit.stat_attr_req", value: { max: 22 }, disabled: false }
        ]
      }
    ]);
    const f = q.filters as Record<string, { filters: Record<string, unknown> }>;
    expect(f.type_filters.filters.rarity).toEqual({ option: "rare" });
    expect(f.equipment_filters.filters.pdps).toEqual({ min: 202 });
    expect(f.equipment_filters.filters.rune_sockets).toEqual({ min: 2 });
    expect(f.misc_filters.filters.ilvl).toEqual({ min: 77 });
    expect(f.misc_filters.filters.quality).toEqual({ min: 20 });
    expect(f.trade_filters.filters.price).toEqual({ option: "divine" });
    expect(f.trade_filters.filters.indexed).toEqual({ option: "1day" });
    expect(f.trade_filters.filters.collapse).toEqual({ option: "true" });
  });
});
