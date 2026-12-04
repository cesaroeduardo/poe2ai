import { NextRequest, NextResponse } from "next/server";
import { requireActionApiKey } from "@/lib/auth";
import { parseCopiedItemText } from "@/lib/catalog/item-parser";
import { parseItemRequestSchema } from "@/lib/companion/schemas";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  const auth = await requireActionApiKey(request);
  if ("response" in auth) return auth.response;

  const limiterKey = auth.userId
    ? `catalog-parse-item:${auth.userId}`
    : `catalog-parse-item:${getClientIp(request)}`;
  const limited = await rateLimit(limiterKey, 60, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const parsedBody = parseItemRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "Invalid request body.", issues: parsedBody.error.flatten() },
      { status: 400 }
    );
  }

  const result = parseCopiedItemText(parsedBody.data.text, {
    slot: parsedBody.data.slot
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  }

  return NextResponse.json(result);
}
