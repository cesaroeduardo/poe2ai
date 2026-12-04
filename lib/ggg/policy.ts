import { createHash } from "crypto";
import { APP_VERSION, GGG_CONTACT_EMAIL } from "@/lib/mcp/constants";

const cooldowns = new Map<string, number>();

export function buildGggUserAgent(clientId: string, version = APP_VERSION) {
  const id = clientId.trim();
  if (!id) {
    throw new Error("GGG client id is required for the User-Agent");
  }
  return `OAuth ${id}/${version} (contact: ${GGG_CONTACT_EMAIL})`;
}

export function hashCooldownKey(prefix: string, secret: string) {
  return `${prefix}:${createHash("sha256").update(secret).digest("hex")}`;
}

export function getGggCooldown(key: string, now = Date.now()) {
  const until = cooldowns.get(key);
  if (!until) return null;
  if (until <= now) {
    cooldowns.delete(key);
    return null;
  }
  return { until };
}

export function setGggCooldown(key: string, until: number) {
  const existing = cooldowns.get(key) ?? 0;
  if (until > existing) {
    cooldowns.set(key, until);
  }
}

export function clearGggCooldown(key: string) {
  cooldowns.delete(key);
}

export function resetGggCooldowns() {
  cooldowns.clear();
}

export function parseRetryAfterSeconds(value: string | null, now = Date.now()) {
  if (!value) return 60;
  const trimmed = value.trim();
  const asNumber = Number(trimmed);
  if (Number.isFinite(asNumber) && asNumber >= 0) {
    return Math.min(Math.ceil(asNumber), 3600);
  }
  const asDate = Date.parse(trimmed);
  if (Number.isFinite(asDate)) {
    return Math.min(Math.max(0, Math.ceil((asDate - now) / 1000)), 3600);
  }
  return 60;
}

export function maxRateLimitPenaltySeconds(headers: Headers) {
  let maxPenalty = 0;
  headers.forEach((value, name) => {
    const normalized = name.toLowerCase();
    if (!normalized.startsWith("x-rate-limit-") || !normalized.endsWith("-state")) return;
    for (const part of value.split(",")) {
      const penalty = Number(part.trim().split(":")[2]);
      if (Number.isFinite(penalty) && penalty > maxPenalty) {
        maxPenalty = penalty;
      }
    }
  });
  return maxPenalty;
}

export function recordGggResponseCooldown(input: {
  key?: string;
  status: number;
  headers: Headers;
  recordUnauthorized?: boolean;
  now?: number;
}) {
  if (!input.key) return;
  const now = input.now ?? Date.now();
  const penaltySeconds = maxRateLimitPenaltySeconds(input.headers);
  let seconds = penaltySeconds;

  if (input.status === 429) {
    seconds = Math.max(seconds, parseRetryAfterSeconds(input.headers.get("retry-after"), now));
  } else if (input.status === 401) {
    if (!input.recordUnauthorized) return;
    seconds = Math.max(seconds, 15);
  } else if (input.status >= 400 && input.status < 500) {
    seconds = Math.max(seconds, 15);
  }

  if (seconds > 0) {
    setGggCooldown(input.key, now + seconds * 1000);
  }
}
