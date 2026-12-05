/**
 * Path of Exile 2 economy (poe.ninja) and official trade2 price-check client.
 * Inspired by Guia do Exilado / Exiled Exchange 2 (MIT) — public read-only queries,
 * strict host allowlist, short timeouts, and in-memory caching.
 */

const GGG_BASE = "https://www.pathofexile.com";
const NINJA_BASE = "https://poe.ninja";
const USER_AGENT = "LuminarchAI/0.1 (https://luminarchai.vercel.app; contact: dudadecesaro@hotmail.com)";

export const NINJA_ECONOMY_TYPES = [
  "Currency",
  "Fragments",
  "Essences",
  "SoulCores",
  "Runes",
  "Ritual",
  "Expedition",
  "Delirium",
  "Breach",
  "UncutGems",
  "Idols"
] as const;

export type NinjaEconomyType = (typeof NINJA_ECONOMY_TYPES)[number];

export type LeagueEconomyLine = {
  id: string;
  name: string;
  divineValue: number;
  exaltedValue: number | null;
  change7d: number | null;
  volumeDivine: number | null;
};

export type LeagueEconomySnapshot = {
  league: string;
  type: NinjaEconomyType;
  primary: string;
  exaltedPerDivine: number | null;
  lines: LeagueEconomyLine[];
  fetchedAt: string;
};

export type TradeListingSummary = {
  priceAmount: number;
  priceCurrency: string;
  accountName: string | null;
  indexedAt: string | null;
  itemName: string;
  itemLevel: number | null;
  corrupted: boolean;
};

export type PriceCheckResult = {
  league: string;
  queryLabel: string;
  totalListings: number;
  tradeUrl: string | null;
  medianPrice: { amount: number; currency: string } | null;
  minPrice: { amount: number; currency: string } | null;
  listings: TradeListingSummary[];
  ninjaMatch: LeagueEconomyLine | null;
  exaltedPerDivine: number | null;
  note?: string;
};

const cache = new Map<string, { at: number; value: unknown }>();
const LEAGUE_TTL_MS = 30 * 60_000;
const NINJA_TTL_MS = 15 * 60_000;
const TRADE_TTL_MS = 5 * 60_000;

function getCached<T>(key: string, ttlMs: number): T | undefined {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) {
    return hit.value as T;
  }
  return undefined;
}

function setCached<T>(key: string, value: T): T {
  cache.set(key, { at: Date.now(), value });
  if (cache.size > 200) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  return value;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/json",
      "User-Agent": USER_AGENT,
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers ?? {})
    },
    signal: AbortSignal.timeout(12_000)
  });

  if (res.status === 429) {
    const retry = res.headers.get("retry-after") || "10";
    throw new Error(`Limite de requisições atingido no Trade/poe.ninja. Tente novamente em ${retry}s.`);
  }
  if (!res.ok) {
    throw new Error(`Falha ao consultar ${new URL(url).host} (HTTP ${res.status}).`);
  }
  return (await res.json()) as T;
}

export async function getActivePoe2League(): Promise<{ suggested: string; leagues: string[] }> {
  const hit = getCached<{ suggested: string; leagues: string[] }>("poe2:leagues", LEAGUE_TTL_MS);
  if (hit) return hit;

  const [tradeLeagues, ninjaState] = await Promise.all([
    fetchJson<{ result?: Array<{ id: string; text?: string }> }>(`${GGG_BASE}/api/trade2/data/leagues`).catch(
      () => null
    ),
    fetchJson<{ economyLeagues?: Array<{ name: string; indexed?: boolean; hardcore?: boolean }> }>(
      `${NINJA_BASE}/poe2/api/data/index-state`
    ).catch(() => null)
  ]);

  const leagues = (tradeLeagues?.result ?? []).map((l) => l.id).filter(Boolean);
  let suggested =
    ninjaState?.economyLeagues?.find(
      (l) => l.indexed && !l.hardcore && l.name !== "Standard" && (leagues.length === 0 || leagues.includes(l.name))
    )?.name ?? "";

  if (!suggested) {
    suggested =
      leagues.find((id) => !/^(HC |Hardcore|Standard|SSF)/i.test(id)) || leagues[0] || "Standard";
  }

  return setCached("poe2:leagues", { suggested, leagues: leagues.length ? leagues : [suggested, "Standard"] });
}

export async function getLeagueEconomy(
  leagueInput?: string,
  type: NinjaEconomyType = "Currency"
): Promise<LeagueEconomySnapshot> {
  const league = leagueInput?.trim() || (await getActivePoe2League()).suggested;
  const cacheKey = `ninja:${league}:${type}`;
  const hit = getCached<LeagueEconomySnapshot>(cacheKey, NINJA_TTL_MS);
  if (hit) return hit;

  const data = await fetchJson<{
    core?: { primary?: string; rates?: Record<string, number> };
    items?: Array<{ id: string; name?: string }>;
    lines?: Array<{
      id: string;
      primaryValue?: number;
      volumePrimaryValue?: number;
      sparkline?: { totalChange?: number };
    }>;
  }>(
    `${NINJA_BASE}/poe2/api/economy/exchange/current/overview?league=${encodeURIComponent(league)}&type=${encodeURIComponent(type)}`
  );

  const primary = data.core?.primary || "divine";
  const rates = data.core?.rates || {};
  const exaltedPerDivine = typeof rates.exalted === "number" && rates.exalted > 0 ? rates.exalted : null;
  const nameMap = new Map((data.items ?? []).map((it) => [it.id, it.name || it.id]));

  const lines: LeagueEconomyLine[] = (data.lines ?? [])
    .filter((l) => typeof l.primaryValue === "number")
    .map((l) => {
      const divineValue = Number(l.primaryValue ?? 0);
      return {
        id: l.id,
        name: nameMap.get(l.id) || l.id,
        divineValue,
        exaltedValue: exaltedPerDivine ? Number((divineValue * exaltedPerDivine).toFixed(2)) : null,
        change7d: typeof l.sparkline?.totalChange === "number" ? l.sparkline.totalChange : null,
        volumeDivine: typeof l.volumePrimaryValue === "number" ? l.volumePrimaryValue : null
      };
    })
    .sort((a, b) => (b.volumeDivine ?? 0) - (a.volumeDivine ?? 0));

  if (!lines.some((l) => l.id === primary)) {
    lines.unshift({
      id: primary,
      name: nameMap.get(primary) || "Divine Orb",
      divineValue: 1,
      exaltedValue: exaltedPerDivine,
      change7d: null,
      volumeDivine: null
    });
  }

  return setCached(cacheKey, {
    league,
    type,
    primary,
    exaltedPerDivine,
    lines,
    fetchedAt: new Date().toISOString()
  });
}

export async function priceCheckPoe2Item(input: {
  league?: string;
  name?: string;
  baseType?: string;
  rarity?: string;
  itemLevel?: number;
  corrupted?: boolean;
}): Promise<PriceCheckResult> {
  const league = input.league?.trim() || (await getActivePoe2League()).suggested;
  const isUnique = (input.rarity ?? "").toLowerCase().includes("unique");
  const isCurrency = (input.rarity ?? "").toLowerCase().includes("currency");
  const queryLabel = [input.name, input.baseType && input.baseType !== input.name ? input.baseType : ""]
    .filter(Boolean)
    .join(" — ") || "Item";

  const economy = await getLeagueEconomy(league, "Currency").catch(() => null);
  const searchName = (input.name || input.baseType || "").trim().toLowerCase();
  const ninjaMatch =
    economy?.lines.find((l) => l.name.toLowerCase() === searchName || l.id.toLowerCase() === searchName) ?? null;

  if (isCurrency && ninjaMatch) {
    return {
      league,
      queryLabel,
      totalListings: 0,
      tradeUrl: null,
      medianPrice: ninjaMatch.exaltedValue
        ? { amount: ninjaMatch.exaltedValue, currency: "exalted" }
        : { amount: ninjaMatch.divineValue, currency: "divine" },
      minPrice: null,
      listings: [],
      ninjaMatch,
      exaltedPerDivine: economy?.exaltedPerDivine ?? null,
      note: "Cotação obtida diretamente do poe.ninja."
    };
  }

  const tradeQuery: Record<string, unknown> = {
    query: {
      status: { option: "online" },
      ...(isUnique && input.name ? { name: input.name } : {}),
      ...(input.baseType ? { type: input.baseType } : !isUnique && input.name ? { type: input.name } : {}),
      filters: {
        ...(input.itemLevel || input.corrupted !== undefined
          ? {
              misc_filters: {
                filters: {
                  ...(input.itemLevel && !isUnique ? { ilvl: { min: Math.max(1, input.itemLevel - 5) } } : {}),
                  ...(input.corrupted !== undefined ? { corrupted: { option: String(input.corrupted) } } : {})
                }
              }
            }
          : {})
      }
    },
    sort: { price: "asc" }
  };

  const cacheKey = `trade:${league}:${JSON.stringify(tradeQuery)}`;
  const cached = getCached<PriceCheckResult>(cacheKey, TRADE_TTL_MS);
  if (cached) return cached;

  const searchRes = await fetchJson<{ id?: string; result?: string[]; total?: number }>(
    `${GGG_BASE}/api/trade2/search/poe2/${encodeURIComponent(league)}`,
    { method: "POST", body: JSON.stringify(tradeQuery) }
  );

  const queryId = searchRes.id || "";
  const ids = (searchRes.result ?? []).slice(0, 8);
  const tradeUrl = queryId ? `${GGG_BASE}/trade2/search/poe2/${encodeURIComponent(league)}/${queryId}` : null;

  if (!ids.length || !queryId) {
    return setCached(cacheKey, {
      league,
      queryLabel,
      totalListings: searchRes.total ?? 0,
      tradeUrl,
      medianPrice: null,
      minPrice: null,
      listings: [],
      ninjaMatch,
      exaltedPerDivine: economy?.exaltedPerDivine ?? null,
      note: "Nenhum anúncio encontrado no Trade oficial com esses filtros."
    });
  }

  const fetched = await fetchJson<{
    result?: Array<{
      listing?: {
        indexed?: string;
        account?: { name?: string };
        price?: { amount?: number; currency?: string };
      };
      item?: {
        name?: string;
        typeLine?: string;
        ilvl?: number;
        corrupted?: boolean;
      };
    }>;
  }>(`${GGG_BASE}/api/trade2/fetch/${ids.join(",")}?query=${encodeURIComponent(queryId)}&realm=poe2`);

  const listings: TradeListingSummary[] = (fetched.result ?? [])
    .filter((entry) => entry?.listing?.price && typeof entry.listing.price.amount === "number")
    .map((entry) => ({
      priceAmount: Number(entry.listing!.price!.amount),
      priceCurrency: String(entry.listing!.price!.currency ?? "exalted"),
      accountName: entry.listing?.account?.name ?? null,
      indexedAt: entry.listing?.indexed ?? null,
      itemName: [entry.item?.name, entry.item?.typeLine].filter(Boolean).join(" ") || queryLabel,
      itemLevel: typeof entry.item?.ilvl === "number" ? entry.item.ilvl : null,
      corrupted: Boolean(entry.item?.corrupted)
    }));

  const minPrice = listings[0]
    ? { amount: listings[0].priceAmount, currency: listings[0].priceCurrency }
    : null;
  const mid = listings[Math.floor(listings.length / 2)];
  const medianPrice = mid ? { amount: mid.priceAmount, currency: mid.priceCurrency } : minPrice;

  return setCached(cacheKey, {
    league,
    queryLabel,
    totalListings: searchRes.total ?? listings.length,
    tradeUrl,
    medianPrice,
    minPrice,
    listings,
    ninjaMatch,
    exaltedPerDivine: economy?.exaltedPerDivine ?? null
  });
}
