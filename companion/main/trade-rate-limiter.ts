export type TradeBucket = "search" | "fetch" | "data";

export type RateLimitWindow = {
  maxHits: number;
  periodSeconds: number;
  penaltySeconds: number;
  currentHits: number;
  activePenaltySeconds: number;
};

export type RateLimitStatus = {
  bucket: TradeBucket;
  remaining: number | null;
  limit: number | null;
  waitSeconds: number;
  blockedUntil: number | null;
};

type BucketState = {
  windows: RateLimitWindow[];
  updatedAt: number;
  blockedUntil: number;
  timestamps: number[];
};

const MAX_TIMESTAMPS = 64;

export function parseRateLimitHeader(
  ruleHeader: string | null,
  stateHeader: string | null
): RateLimitWindow[] {
  if (!ruleHeader || !stateHeader) return [];
  const rules = ruleHeader.split(",").map((s) => s.trim()).filter(Boolean);
  const states = stateHeader.split(",").map((s) => s.trim()).filter(Boolean);
  const count = Math.min(rules.length, states.length);
  const windows: RateLimitWindow[] = [];

  for (let i = 0; i < count; i++) {
    const [maxHits, periodSeconds, penaltySeconds] = rules[i].split(":").map(Number);
    const [currentHits, , activePenaltySeconds] = states[i].split(":").map(Number);
    if (
      !Number.isFinite(maxHits) ||
      !Number.isFinite(periodSeconds) ||
      !Number.isFinite(currentHits) ||
      maxHits <= 0 ||
      periodSeconds <= 0
    ) {
      continue;
    }
    windows.push({
      maxHits,
      periodSeconds,
      penaltySeconds: Number.isFinite(penaltySeconds) ? penaltySeconds : 0,
      currentHits,
      activePenaltySeconds: Number.isFinite(activePenaltySeconds) ? activePenaltySeconds : 0
    });
  }

  return windows;
}

export class TradeRateLimiter {
  private buckets = new Map<TradeBucket, BucketState>();
  private queue: Promise<unknown> = Promise.resolve();
  private readonly now: () => number;
  private readonly sleep: (ms: number) => Promise<void>;
  /** Max proactive wait before failing fast with a user-friendly countdown. */
  private readonly maxAutoWaitMs: number;

  constructor(options?: {
    now?: () => number;
    sleep?: (ms: number) => Promise<void>;
    maxAutoWaitMs?: number;
  }) {
    this.now = options?.now ?? (() => Date.now());
    this.sleep = options?.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.maxAutoWaitMs = options?.maxAutoWaitMs ?? 4_000;
  }

  private getState(bucket: TradeBucket): BucketState {
    let state = this.buckets.get(bucket);
    if (!state) {
      state = { windows: [], updatedAt: 0, blockedUntil: 0, timestamps: [] };
      this.buckets.set(bucket, state);
    }
    return state;
  }

  private computeWaitMs(state: BucketState): number {
    const current = this.now();
    if (state.blockedUntil > current) {
      return state.blockedUntil - current;
    }

    let waitMs = 0;
    for (const w of state.windows) {
      const periodMs = w.periodSeconds * 1_000;
      const recentLocalHits = state.timestamps.filter((t) => current - t < periodMs).length;
      const elapsedSinceHeader = current - state.updatedAt;
      const headerStillFresh = state.updatedAt > 0 && elapsedSinceHeader < periodMs;
      const effectiveHits = headerStillFresh
        ? Math.max(w.currentHits, recentLocalHits)
        : recentLocalHits;

      // Leave a 1-hit safety margin on windows >= 2 so we never trigger GGG's 60s+ penalty.
      const safeCap = w.maxHits >= 2 ? w.maxHits - 1 : w.maxHits;
      if (effectiveHits >= safeCap) {
        const oldestRelevant = state.timestamps.find((t) => current - t < periodMs);
        const untilExpire = oldestRelevant
          ? oldestRelevant + periodMs - current + 150
          : Math.max(500, periodMs - elapsedSinceHeader + 150);
        waitMs = Math.max(waitMs, untilExpire);
      }
    }
    return Math.max(0, waitMs);
  }

  getStatus(bucket: TradeBucket): RateLimitStatus {
    const state = this.getState(bucket);
    const waitMs = this.computeWaitMs(state);
    const current = this.now();

    let minRemaining: number | null = null;
    let tightestLimit: number | null = null;
    for (const w of state.windows) {
      const periodMs = w.periodSeconds * 1_000;
      const recentLocalHits = state.timestamps.filter((t) => current - t < periodMs).length;
      const elapsed = current - state.updatedAt;
      const effectiveHits = state.updatedAt > 0 && elapsed < periodMs
        ? Math.max(w.currentHits, recentLocalHits)
        : recentLocalHits;
      const rem = Math.max(0, w.maxHits - effectiveHits);
      if (minRemaining === null || rem < minRemaining) {
        minRemaining = rem;
        tightestLimit = w.maxHits;
      }
    }

    return {
      bucket,
      remaining: minRemaining,
      limit: tightestLimit,
      waitSeconds: Math.ceil(waitMs / 1_000),
      blockedUntil: state.blockedUntil > current ? state.blockedUntil : null
    };
  }

  recordResponse(bucket: TradeBucket, headers: Headers, status: number): void {
    const state = this.getState(bucket);
    const current = this.now();

    const ipWindows = parseRateLimitHeader(
      headers.get("x-rate-limit-ip"),
      headers.get("x-rate-limit-ip-state")
    );
    const accWindows = parseRateLimitHeader(
      headers.get("x-rate-limit-account"),
      headers.get("x-rate-limit-account-state")
    );
    const merged = [...ipWindows, ...accWindows];
    if (merged.length > 0) {
      state.windows = merged;
      state.updatedAt = current;
      const maxPenalty = Math.max(0, ...merged.map((w) => w.activePenaltySeconds));
      if (maxPenalty > 0) {
        state.blockedUntil = Math.max(state.blockedUntil, current + maxPenalty * 1_000);
      }
    }

    if (status === 429) {
      const retryHeader = Number(headers.get("retry-after"));
      const retrySec = Number.isFinite(retryHeader) && retryHeader > 0 ? retryHeader : 10;
      state.blockedUntil = Math.max(state.blockedUntil, current + retrySec * 1_000);
    }
  }

  async schedule<T>(bucket: TradeBucket, fn: () => Promise<T>): Promise<T> {
    const run = async (): Promise<T> => {
      const state = this.getState(bucket);
      const waitMs = this.computeWaitMs(state);

      if (waitMs > this.maxAutoWaitMs) {
        const secs = Math.max(1, Math.ceil(waitMs / 1_000));
        throw new Error(
          `Proteção de rate limit do Trade ativa. Aguarde ${secs}s antes da próxima busca.`
        );
      }
      if (waitMs > 0) {
        await this.sleep(waitMs);
      }

      const now = this.now();
      state.timestamps.push(now);
      if (state.timestamps.length > MAX_TIMESTAMPS) {
        state.timestamps.splice(0, state.timestamps.length - MAX_TIMESTAMPS);
      }

      return fn();
    };

    const next = this.queue.then(run, run);
    this.queue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }
}
