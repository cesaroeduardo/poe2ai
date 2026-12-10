export type TradeStatEntry = {
  id: string;
  text: string;
  type: string;
};

export type TradeStatIndex = {
  byNormalized: Map<string, TradeStatEntry[]>;
  fetchedAt: number;
};

const STATS_TTL_MS = 6 * 60 * 60_000; // 6 hours
let cachedIndex: TradeStatIndex | null = null;
let inflightStats: Promise<TradeStatIndex | null> | null = null;

export function normalizeModTemplate(text: string): string {
  return text
    .replace(/\r?\n/g, " ")
    .replace(/\[([^\]|]+)\|([^\]]+)\]/g, "$2")
    .replace(/\[([^\]]+)\]/g, "$1")
    .replace(/[+-]?\d+(?:\.\d+)?(?:\s*(?:to|-|–)\s*[+-]?\d+(?:\.\d+)?)?/g, "#")
    .replace(/#%/g, "#%")
    .replace(/\s*\((?:local|implicit|enchant|rune|fractured|desecrated|crafted)\)\s*/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function buildTradeStatIndex(
  groups: Array<{ label?: string; entries?: Array<{ id?: string; text?: string; type?: string }> }>
): TradeStatIndex {
  const byNormalized = new Map<string, TradeStatEntry[]>();
  for (const group of groups) {
    for (const entry of group.entries ?? []) {
      if (!entry?.id || !entry?.text) continue;
      const norm = normalizeModTemplate(entry.text);
      if (!norm) continue;
      const list = byNormalized.get(norm) ?? [];
      list.push({
        id: entry.id,
        text: entry.text,
        type: (entry.type || group.label || "explicit").toLowerCase()
      });
      byNormalized.set(norm, list);
    }
  }
  return { byNormalized, fetchedAt: Date.now() };
}

export function resolveTradeStatId(
  index: TradeStatIndex | null,
  modText: string,
  kind?: string
): string | null {
  if (!index || !modText.trim()) return null;
  const norm = normalizeModTemplate(modText);
  const candidates =
    index.byNormalized.get(norm) ??
    index.byNormalized.get(norm.replace(/^\+/, "")) ??
    index.byNormalized.get(`+${norm}`);
  if (!candidates?.length) return null;

  const preferredType = (kind || "explicit").toLowerCase();
  const exactType = candidates.find(
    (c) => c.type === preferredType || c.id.startsWith(`${preferredType}.`)
  );
  if (exactType) return exactType.id;

  const explicit = candidates.find((c) => c.type === "explicit" || c.id.startsWith("explicit."));
  return explicit?.id ?? candidates[0].id;
}

export async function getTradeStatIndex(
  fetcher: () => Promise<{
    result?: Array<{ label?: string; entries?: Array<{ id?: string; text?: string; type?: string }> }>;
  }>
): Promise<TradeStatIndex | null> {
  if (cachedIndex && Date.now() - cachedIndex.fetchedAt < STATS_TTL_MS) {
    return cachedIndex;
  }
  if (inflightStats) return inflightStats;
  inflightStats = fetcher()
    .then((data) => {
      if (!data?.result?.length) return cachedIndex;
      cachedIndex = buildTradeStatIndex(data.result);
      return cachedIndex;
    })
    .catch(() => cachedIndex)
    .finally(() => {
      inflightStats = null;
    });
  return inflightStats;
}
