import { NextRequest, NextResponse } from "next/server";
import { requireActionAuth } from "@/lib/auth";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { httpErrorFromPoe, poeService } from "@/lib/poe/service";

type Params = {
  params: Promise<{ characterId: string }>;
};

export async function GET(request: NextRequest, { params }: Params) {
  const auth = await requireActionAuth(request);
  if ("response" in auth) return auth.response;

  const { characterId } = await params;
  const limited = await rateLimit(`poe-equipment:${auth.context.userId}:${getClientIp(request)}`, 60, 60_000);
  if (!limited.ok) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  try {
    const payload = await poeService.getCharacterEquipment(auth.context.userId, decodeURIComponent(characterId));
    return NextResponse.json(payload);
  } catch (error) {
    const httpError = httpErrorFromPoe(error, "Unable to load character equipment.");
    const response = NextResponse.json({ error: httpError.message }, { status: httpError.status });
    if (httpError.retryAfterSeconds) response.headers.set("Retry-After", String(httpError.retryAfterSeconds));
    return response;
  }
}
