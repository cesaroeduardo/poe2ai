import type { EconomyCurrency, EconomySnapshot, PriceCheckResponse } from "../shared/types";

const GGG = "https://www.pathofexile.com";
const NINJA = "https://poe.ninja";
const POE_CDN = "https://web.poecdn.com";

const cache = new Map<string, { at: number; value: unknown }>();
const LEAGUE_TTL = 30 * 60_000;
const NINJA_TTL = 15 * 60_000;
const TRADE_TTL = 5 * 60_000;

function getCached<T>(key: string, ttl: number): T | undefined {
  const hit = cache.get(key);
  return hit && Date.now() - hit.at < ttl ? (hit.value as T) : undefined;
}

function setCached<T>(key: string, value: T): T {
  cache.set(key, { at: Date.now(), value });
  return value;
}

async function fetchJson<T>(url: string, version: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/json",
      "User-Agent": `LuminarchCompanion/${version}`,
      ...(init?.body ? { "Content-Type": "application/json" } : {})
    },
    signal: AbortSignal.timeout(12_000)
  });

  if (res.status === 429) {
    const retry = res.headers.get("retry-after") || "10";
    throw new Error(`Limite de buscas atingido no Trade. Aguarde ${retry}s.`);
  }
  if (!res.ok) {
    throw new Error(`Erro HTTP ${res.status} ao consultar ${new URL(url).host}.`);
  }
  return (await res.json()) as T;
}

export async function getActiveLeague(version: string): Promise<string> {
  const hit = getCached<string>("league", LEAGUE_TTL);
  if (hit) return hit;

  const [tradeRes, ninjaRes] = await Promise.all([
    fetchJson<{ result?: Array<{ id: string }> }>(`${GGG}/api/trade2/data/leagues`, version).catch(() => null),
    fetchJson<{ economyLeagues?: Array<{ name: string; indexed?: boolean; hardcore?: boolean }> }>(
      `${NINJA}/poe2/api/data/index-state`,
      version
    ).catch(() => null)
  ]);

  const ids = (tradeRes?.result ?? []).map((l) => l.id).filter(Boolean);
  let suggested =
    ninjaRes?.economyLeagues?.find(
      (l) => l.indexed && !l.hardcore && l.name !== "Standard" && (ids.length === 0 || ids.includes(l.name))
    )?.name ?? "";

  if (!suggested) {
    suggested = ids.find((id) => !/^(HC |Hardcore|Standard|SSF)/i.test(id)) || ids[0] || "Standard";
  }
  return setCached("league", suggested);
}

type NinjaCurrency = { id: string; name?: string; image?: string };

function currencyImage(image?: string): string | null {
  if (!image) return null;
  try {
    const url = new URL(image, POE_CDN);
    return url.origin === POE_CDN && url.pathname.startsWith("/gen/image/") ? url.href : null;
  } catch {
    return null;
  }
}

const validNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

export async function fetchEconomySnapshot(
  version: string,
  leagueInput?: string,
  type = "Currency"
): Promise<EconomySnapshot> {
  const league = leagueInput?.trim() || (await getActiveLeague(version));
  const key = `ninja:${league}:${type}`;
  const hit = getCached<EconomySnapshot>(key, NINJA_TTL);
  if (hit) return hit;

  const j = await fetchJson<{
    core?: { primary?: string; rates?: Record<string, number>; items?: NinjaCurrency[] };
    items?: NinjaCurrency[];
    lines?: Array<{
      id: string;
      primaryValue?: number;
      volumePrimaryValue?: number;
      maxVolumeCurrency?: string;
      maxVolumeRate?: number;
      sparkline?: { totalChange?: number; data?: Array<number | null> };
    }>;
  }>(
    `${NINJA}/poe2/api/economy/exchange/current/overview?league=${encodeURIComponent(league)}&type=${encodeURIComponent(type)}`,
    version
  );

  const primary = j.core?.primary || "divine";
  const exRate = typeof j.core?.rates?.exalted === "number" && j.core.rates.exalted > 0 ? j.core.rates.exalted : null;
  const items = new Map([...(j.core?.items ?? []), ...(j.items ?? [])].map((item) => [item.id, item]));
  const describeCurrency = (id: string): EconomyCurrency => ({
    id,
    name: items.get(id)?.name || id,
    iconUrl: currencyImage(items.get(id)?.image)
  });

  const lines = (j.lines ?? [])
    .flatMap((l) => {
      if (!validNumber(l.primaryValue) || l.primaryValue < 0) return [];
      const value = l.primaryValue;
      const { name, iconUrl } = describeCurrency(l.id);
      // The provider's max-volume rate is item units per one unit of the paired currency.
      const inverse = validNumber(l.maxVolumeRate) && l.maxVolumeRate > 0 ? 1 / l.maxVolumeRate : null;
      return [{
        id: l.id,
        name,
        iconUrl,
        divineValue: value,
        exaltedValue: primary === "divine" && exRate ? Number((value * exRate).toFixed(2)) : null,
        change7d: validNumber(l.sparkline?.totalChange) ? l.sparkline.totalChange : null,
        sparkline: (l.sparkline?.data ?? []).map((sample) => validNumber(sample) ? sample : null),
        volumePerHour: validNumber(l.volumePrimaryValue) && l.volumePrimaryValue >= 0 ? l.volumePrimaryValue : null,
        popularPair: l.maxVolumeCurrency && validNumber(inverse)
          ? { currency: describeCurrency(l.maxVolumeCurrency), currencyPerItem: inverse }
          : null
      }];
    })
    .sort((a, b) => b.divineValue - a.divineValue)
    .slice(0, 30);

  return setCached(key, {
    primaryCurrency: describeCurrency(primary),
    league,
    type,
    exaltedPerDivine: exRate,
    lines,
    fetchedAt: new Date().toISOString()
  });
}

export async function runPriceCheck(
  version: string,
  input: {
    name?: string;
    baseType?: string;
    rarity?: string;
    itemLevel?: number;
    corrupted?: boolean;
    league?: string;
  }
): Promise<PriceCheckResponse> {
  const league = input.league?.trim() || (await getActiveLeague(version));
  const isUnique = (input.rarity ?? "").toLowerCase().includes("unique");
  const isCurrency = (input.rarity ?? "").toLowerCase().includes("currency");
  const queryLabel =
    [input.name, input.baseType && input.baseType !== input.name ? input.baseType : ""].filter(Boolean).join(" — ") ||
    "Item";

  const econ = await fetchEconomySnapshot(version, league, "Currency").catch(() => null);
  const needle = (input.name || input.baseType || "").trim().toLowerCase();
  const ninjaLine = econ?.lines.find((l) => l.name.toLowerCase() === needle || l.id.toLowerCase() === needle) ?? null;

  if (isCurrency && ninjaLine) {
    return {
      ok: true,
      league,
      queryLabel,
      totalListings: 0,
      tradeUrl: null,
      minPrice: null,
      medianPrice: ninjaLine.exaltedValue
        ? { amount: ninjaLine.exaltedValue, currency: "exalted" }
        : { amount: ninjaLine.divineValue, currency: econ?.primaryCurrency.id ?? "divine" },
      listings: [],
      exaltedPerDivine: econ?.exaltedPerDivine ?? null,
      note: "Cotação direta do poe.ninja."
    };
  }

  const query = {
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

  const key = `trade:${league}:${JSON.stringify(query)}`;
  const hit = getCached<PriceCheckResponse>(key, TRADE_TTL);
  if (hit) return hit;

  const search = await fetchJson<{ id?: string; result?: string[]; total?: number }>(
    `${GGG}/api/trade2/search/poe2/${encodeURIComponent(league)}`,
    version,
    { method: "POST", body: JSON.stringify(query) }
  );

  const queryId = search.id || "";
  const ids = (search.result ?? []).slice(0, 8);
  const tradeUrl = queryId ? `${GGG}/trade2/search/poe2/${encodeURIComponent(league)}/${queryId}` : null;

  if (!ids.length || !queryId) {
    return setCached(key, {
      ok: true,
      league,
      queryLabel,
      totalListings: search.total ?? 0,
      tradeUrl,
      minPrice: null,
      medianPrice: null,
      listings: [],
      exaltedPerDivine: econ?.exaltedPerDivine ?? null,
      note: "Nenhum anúncio online encontrado com esses filtros."
    });
  }

  const fetched = await fetchJson<{
    result?: Array<{
      listing?: { price?: { amount?: number; currency?: string }; account?: { name?: string }; indexed?: string };
      item?: { name?: string; typeLine?: string; ilvl?: number; corrupted?: boolean };
    }>;
  }>(`${GGG}/api/trade2/fetch/${ids.join(",")}?query=${encodeURIComponent(queryId)}&realm=poe2`, version);

  const listings = (fetched.result ?? [])
    .filter((r) => typeof r?.listing?.price?.amount === "number")
    .map((r) => ({
      priceAmount: Number(r.listing!.price!.amount),
      priceCurrency: String(r.listing!.price!.currency ?? "exalted"),
      accountName: r.listing?.account?.name ?? null,
      itemName: [r.item?.name, r.item?.typeLine].filter(Boolean).join(" ") || queryLabel,
      itemLevel: typeof r.item?.ilvl === "number" ? r.item.ilvl : null
    }));

  const minPrice = listings[0] ? { amount: listings[0].priceAmount, currency: listings[0].priceCurrency } : null;
  const mid = listings[Math.floor(listings.length / 2)];
  const medianPrice = mid ? { amount: mid.priceAmount, currency: mid.priceCurrency } : minPrice;

  return setCached(key, {
    ok: true,
    league,
    queryLabel,
    totalListings: search.total ?? listings.length,
    tradeUrl,
    minPrice,
    medianPrice,
    listings,
    exaltedPerDivine: econ?.exaltedPerDivine ?? null
  });
}
