import { describe, expect, it, vi } from "vitest";
import { castleEdges, filterCastles, parseCastleSnapshot } from "../shared/castles";
import { CASTLES_SOURCE, makeCastlesClient } from "../main/castles-client";

const date = "2026-12-17T02:54:53Z";
const fixture = {
  data: [{
    index: 0, block_x: -2, block_y: 12, captured: "2026-12-14T12:56:54Z", faction: "Ezomyte",
    account: "Example#1234", relative_strength: .746644, commanders: 24, adjacent_castle_indices: [4, 79, 4, 0], flags: {}
  }, {
    index: 4, block_x: 8, block_y: 4, captured: "2026-12-15T10:33:41Z", faction: "Karui",
    account: "Example#5678", relative_strength: 0, commanders: 0, adjacent_castle_indices: [0], flags: {}
  }, {
    index: 18, block_x: 4, block_y: 2, captured: "", faction: null,
    account: null, relative_strength: null, commanders: null, adjacent_castle_indices: [], flags: {}
  }],
  meta: { last_update: date }
};

describe("mapa da liga Conquerors", () => {
  it("retém valores zero, vizinhos sem dados e evita arestas duplicadas", () => {
    const data = parseCastleSnapshot(fixture, date);
    expect(data.updatedAt).toBe("2026-12-17T02:54:53.000Z");
    expect(data.castles[0].adjacentIndices).toEqual([4, 79]);
    expect(data.castles[1]).toMatchObject({ index: 4, relativeStrength: 0, commanders: 0 });
    expect(castleEdges(data.castles)).toEqual([[0,4]]);
  });

  it("busca por ID ou ocupante, filtra facção e mantém valores ausentes no fim", () => {
    const data = parseCastleSnapshot(fixture, date);
    expect(filterCastles(data.castles, "#0", "all", "index").map(castle => castle.index)).toEqual([0]);
    expect(filterCastles(data.castles, "5678", "Ezomyte", "index")).toEqual([]);
    expect(filterCastles(data.castles, "Example#5678", "Karui", "index").map(castle => castle.index)).toEqual([4]);
    expect(filterCastles(data.castles, "", "all", "strength-asc").map(castle => castle.index)).toEqual([4, 0, 18]);
    expect(filterCastles(data.castles, "", "all", "strength-desc").map(castle => castle.index)).toEqual([0, 4, 18]);
  });

  it("só consulta o endpoint público fixo, deduplica chamadas e reaproveita cache", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(fixture)));
    const get = makeCastlesClient(fetcher, () => Date.parse(date));
    const [first, repeated] = await Promise.all([get(), get(true)]);
    expect(first).toEqual(repeated);
    expect(first.ok).toBe(true);
    expect(await get()).toEqual(first);
    expect(await get(true)).toEqual(first);
    expect(fetcher).toHaveBeenCalledExactlyOnceWith(CASTLES_SOURCE, expect.objectContaining({
      redirect: "error", credentials: "omit"
    }));
  });

  it("preserva o mapa anterior quando a fonte falha e respeita Retry-After", async () => {
    let now = Date.parse(date);
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(JSON.stringify(fixture)))
      .mockResolvedValueOnce(new Response(null, { status: 429, headers: { "Retry-After": "120" } }))
      .mockResolvedValueOnce(new Response("not json"));
    const get = makeCastlesClient(fetcher, () => now);
    const first = await get();
    now += 11_000;
    expect(await get(true)).toMatchObject({ ok: true, stale: true, data: first.ok ? first.data : null });
    now += 100_000;
    expect(await get(true)).toMatchObject({ ok: true, stale: true });
    expect(fetcher).toHaveBeenCalledTimes(2);
    now += 21_000;
    expect(await get(true)).toMatchObject({ ok: true, stale: true });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("retorna erro explícito para resposta inválida quando não há cache", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ data: [{ index: -1 }] })));
    expect(await makeCastlesClient(fetcher)()).toMatchObject({ ok: false, error: expect.stringMatching(/castelos/) });
  });
});
