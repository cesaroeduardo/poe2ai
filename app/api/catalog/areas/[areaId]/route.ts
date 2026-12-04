import { NextRequest, NextResponse } from "next/server";
import { requireActionApiKey } from "@/lib/auth";
import { getCatalogAreaDetail } from "@/lib/catalog/store";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ areaId: string }> }
) {
  const auth = await requireActionApiKey(request);
  if ("response" in auth) return auth.response;

  const limiterKey = auth.userId
    ? `catalog-area:${auth.userId}`
    : `catalog-area:${getClientIp(request)}`;
  const limited = await rateLimit(limiterKey, 60, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { areaId } = await context.params;
  const decoded = decodeURIComponent(areaId ?? "").trim();
  if (!decoded || decoded.length > 120) {
    return NextResponse.json({ error: "Invalid area identifier." }, { status: 400 });
  }

  const detail = await getCatalogAreaDetail(decoded);
  if (!detail) {
    return NextResponse.json({ error: `Area "${decoded}" was not found in the catalog.` }, { status: 404 });
  }

  return NextResponse.json(detail);
}
