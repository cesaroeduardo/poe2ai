export const CASTLES_LEAGUE = "Conquerors of Wraeclast";
export const CASTLE_FACTIONS = ["Ezomyte", "Karui", "Maraketh"] as const;
export type CastleFaction = typeof CASTLE_FACTIONS[number];

export type LeagueCastle = {
  index: number;
  x: number;
  y: number;
  faction: CastleFaction | null;
  account: string | null;
  capturedAt: string | null;
  relativeStrength: number | null;
  commanders: number | null;
  adjacentIndices: number[];
};
export type CastleSnapshot = { castles: LeagueCastle[]; updatedAt: string | null; fetchedAt: string };
export type CastleResponse =
  | { ok: true; data: CastleSnapshot; stale?: boolean; error?: string }
  | { ok: false; error: string };

function object(raw: unknown): Record<string, unknown> | null {
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : null;
}

function integer(raw: unknown, min: number, max: number): number | null {
  return typeof raw === "number" && Number.isInteger(raw) && raw >= min && raw <= max ? raw : null;
}

function isoTime(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 40 || !/^\d{4}-\d{2}-\d{2}T/.test(raw)) return null;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

export function parseCastleSnapshot(payload: unknown, fetchedAt: string): CastleSnapshot {
  const root = object(payload);
  if (!root || !Array.isArray(root.data) || !root.data.length || root.data.length > 1000) {
    throw new Error("A Grinding Gear Games não retornou um mapa de castelos válido.");
  }
  const seen = new Set<number>();
  const castles = root.data.flatMap((raw): LeagueCastle[] => {
    const row = object(raw);
    if (!row) return [];
    const index = integer(row.index, 0, 100_000);
    const x = integer(row.block_x, -1000, 1000);
    const y = integer(row.block_y, -1000, 1000);
    if (index === null || x === null || y === null || seen.has(index)) return [];
    seen.add(index);
    const faction = CASTLE_FACTIONS.find(name => name === row.faction) ?? null;
    const account = typeof row.account === "string" ? row.account.trim().slice(0, 100) || null : null;
    const relativeStrength = typeof row.relative_strength === "number" && row.relative_strength >= 0 && row.relative_strength <= 1
      ? row.relative_strength : null;
    const adjacent = Array.isArray(row.adjacent_castle_indices) ? row.adjacent_castle_indices.slice(0, 100) : [];
    const adjacentIndices = Array.from(new Set(adjacent.filter((id): id is number => integer(id, 0, 100_000) !== null && id !== index)));
    return [{ index, x, y, faction, account, relativeStrength, adjacentIndices,
      capturedAt: isoTime(row.captured), commanders: integer(row.commanders, 0, 100_000_000) }];
  });
  if (!castles.length) throw new Error("A fonte oficial não retornou castelos válidos.");
  return { castles, fetchedAt, updatedAt: isoTime(object(root.meta)?.last_update) };
}

export type CastleFilter = "all" | "unknown" | CastleFaction;
export type CastleSort = "index" | "strength-asc" | "strength-desc" | "commanders";
export const castleLabel = (index: number) => "Castelo #" + index;

export function filterCastles(castles: LeagueCastle[], query: string, faction: CastleFilter, sort: CastleSort): LeagueCastle[] {
  const search = query.trim().toLowerCase();
  const numericSearch = search.match(/^(?:castelo\s*)?#?(\d+)$/i);
  return castles.filter(castle =>
    (faction === "all" || (faction === "unknown" ? castle.faction === null : castle.faction === faction)) &&
    (!search || (numericSearch ? castle.index === Number(numericSearch[1]) :
      castleLabel(castle.index).toLowerCase().includes(search) ||
      (castle.faction ?? "").toLowerCase().includes(search) ||
      (castle.account ?? "").toLowerCase().includes(search)))
  ).sort((a, b) => {
    if (sort === "commanders") return ((b.commanders ?? -1) - (a.commanders ?? -1)) || a.index - b.index;
    if (sort === "strength-asc" || sort === "strength-desc") {
      if (a.relativeStrength === null) return b.relativeStrength === null ? a.index - b.index : 1;
      if (b.relativeStrength === null) return -1;
      return (a.relativeStrength - b.relativeStrength) * (sort === "strength-asc" ? 1 : -1) || a.index - b.index;
    }
    return a.index - b.index;
  });
}

export function castleEdges(castles: LeagueCastle[]): [number, number][] {
  const available = new Set(castles.map(castle => castle.index));
  const edges = new Map<string, [number, number]>();
  for (const castle of castles) {
    for (const neighbor of castle.adjacentIndices) {
      if (!available.has(neighbor) || neighbor === castle.index) continue;
      const edge: [number, number] = [Math.min(castle.index, neighbor), Math.max(castle.index, neighbor)];
      edges.set(edge.join(":"), edge);
    }
  }
  return [...edges.values()];
}
