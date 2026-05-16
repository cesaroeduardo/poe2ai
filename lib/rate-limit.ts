import { NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

type Bucket = {
  count: number;
  resetAt: number;
};

type RateLimitRow = {
  ok: boolean;
  remaining: number;
  reset_at: string;
};

const buckets = new Map<string, Bucket>();

export function getClientIp(request: NextRequest) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

function inMemoryRateLimit(key: string, limit = 30, windowMs = 60_000) {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, resetAt: now + windowMs };
  }

  if (existing.count >= limit) {
    return { ok: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  return { ok: true, remaining: limit - existing.count, resetAt: existing.resetAt };
}

export async function rateLimit(key: string, limit = 30, windowMs = 60_000) {
  try {
    const supabase = createServiceClient();
    const { data, error } = await supabase
      .rpc("consume_rate_limit", {
        p_key: key,
        p_limit: limit,
        p_window_seconds: Math.ceil(windowMs / 1000)
      })
      .single();

    if (error || !data) {
      return inMemoryRateLimit(key, limit, windowMs);
    }

    const row = data as RateLimitRow;

    return {
      ok: Boolean(row.ok),
      remaining: Number(row.remaining ?? 0),
      resetAt: new Date(row.reset_at).getTime()
    };
  } catch {
    return inMemoryRateLimit(key, limit, windowMs);
  }
}
