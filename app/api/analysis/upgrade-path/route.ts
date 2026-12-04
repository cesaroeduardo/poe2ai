import { NextRequest, NextResponse } from "next/server";
import { requireActionApiKey } from "@/lib/auth";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { httpErrorFromPoe, poeService } from "@/lib/poe/service";
import { upgradePathSchema } from "@/lib/schemas";

export async function POST(request: NextRequest) {
  const auth = await requireActionApiKey(request);
  if ("response" in auth) return auth.response;

  const limiterKey = auth.userId ? `analysis:${auth.userId}` : `analysis:manual:${getClientIp(request)}`;
  const limited = await rateLimit(limiterKey, 30, 60_000);
  if (!limited.ok) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  const parsed = upgradePathSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request body.", issues: parsed.error.flatten() }, { status: 400 });
  }

  try {
    return NextResponse.json(await poeService.prepareUpgradePath(auth.userId, parsed.data));
  } catch (error) {
    const httpError = httpErrorFromPoe(error, "Unable to prepare upgrade-path analysis payload.");
    const response = NextResponse.json({ error: httpError.message }, { status: httpError.status });
    if (httpError.retryAfterSeconds) response.headers.set("Retry-After", String(httpError.retryAfterSeconds));
    return response;
  }
}
