import { NextRequest, NextResponse } from "next/server";
import { requireActionAuth } from "@/lib/auth";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { httpErrorFromPoe, poeService } from "@/lib/poe/service";

export async function GET(request: NextRequest) {
  const auth = await requireActionAuth(request);
  if ("response" in auth) return auth.response;

  const limited = await rateLimit(`poe-characters:${auth.context.userId}:${getClientIp(request)}`, 60, 60_000);
  if (!limited.ok) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  try {
    return NextResponse.json(await poeService.listCharacters(auth.context.userId));
  } catch (error) {
    const httpError = httpErrorFromPoe(error, "Unable to load Path of Exile characters.");
    const response = NextResponse.json({ error: httpError.message }, { status: httpError.status });
    if (httpError.retryAfterSeconds) response.headers.set("Retry-After", String(httpError.retryAfterSeconds));
    return response;
  }
}
