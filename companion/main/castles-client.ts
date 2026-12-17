import { CASTLES_LEAGUE, parseCastleSnapshot, type CastleResponse, type CastleSnapshot } from "../shared/castles";

export const CASTLES_SOURCE = "https://web.poecdn.com/api/endgame-castles/" + encodeURIComponent(CASTLES_LEAGUE);
const CACHE_MS = 60_000;
const COOLDOWN_MS = 10_000;
const MAX_BYTES = 512 * 1024;

async function readBoundedJson(response: Response): Promise<unknown> {
  if (!response.body || Number(response.headers.get("content-length") ?? 0) > MAX_BYTES) {
    throw new Error("Mapa público fora do tamanho esperado.");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let body = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) {
        await reader.cancel();
        throw new Error("Mapa público fora do tamanho esperado.");
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode()) as unknown;
  } finally {
    reader.releaseLock();
  }
}

export function makeCastlesClient(fetcher: typeof fetch = fetch, clock = Date.now) {
  let cache: CastleSnapshot | undefined;
  let attemptedAt: number | undefined;
  let noRetryUntil = 0;
  let lastError: string | undefined;
  let request: Promise<CastleResponse> | undefined;

  function fallback(error: string): CastleResponse {
    return cache ? { ok: true, data: cache, stale: true, error } : { ok: false, error };
  }

  return function getCastles(force = false): Promise<CastleResponse> {
    if (request) return request;
    const now = clock();
    if (cache && !force && !lastError && now - Date.parse(cache.fetchedAt) < CACHE_MS) return Promise.resolve({ ok: true, data: cache });
    if (now < noRetryUntil) return Promise.resolve(fallback(lastError ?? "A fonte oficial limitou as consultas. Tente novamente mais tarde."));
    if (attemptedAt !== undefined && now - attemptedAt < COOLDOWN_MS) {
      if (lastError) return Promise.resolve(fallback(lastError));
      if (cache) return Promise.resolve({ ok: true, data: cache });
    }

    attemptedAt = now;
    request = (async () => {
      try {
        const response = await fetcher(CASTLES_SOURCE, {
          headers: { Accept: "application/json" },
          credentials: "omit",
          redirect: "error",
          signal: AbortSignal.timeout(12_000)
        });
        if (response.status === 429) {
          const retryAfter = response.headers.get("retry-after");
          const seconds = retryAfter === null ? NaN : Number(retryAfter);
          const delay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(retryAfter ?? "") - clock();
          noRetryUntil = clock() + Math.max(60_000, Number.isFinite(delay) ? delay : 0);
          throw new Error("A fonte oficial limitou as consultas. Tente novamente mais tarde.");
        }
        if (!response.ok) throw new Error("A fonte oficial retornou HTTP " + response.status + ".");
        cache = parseCastleSnapshot(await readBoundedJson(response), new Date(clock()).toISOString());
        lastError = undefined;
        return { ok: true as const, data: cache };
      } catch (error) {
        lastError = error instanceof Error && /^A (fonte oficial|Grinding Gear Games)/.test(error.message)
          ? error.message : "Não foi possível consultar o mapa público da liga.";
        return fallback(lastError);
      }
    })().finally(() => { request = undefined; });
    return request;
  };
}

export const fetchLeagueCastles = makeCastlesClient();
