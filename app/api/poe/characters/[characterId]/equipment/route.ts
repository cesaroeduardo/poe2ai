import { NextRequest, NextResponse } from "next/server";
import { requireActionAuth } from "@/lib/auth";
import { getCharacterEquipment } from "@/lib/ggg/client";
import { getActiveConnection, getValidAccessToken } from "@/lib/ggg/tokens";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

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
    const connection = await getActiveConnection(auth.context.userId);
    if (!connection) return NextResponse.json({ error: "GGG account is not connected." }, { status: 409 });

    const accessToken = await getValidAccessToken(connection);
    const payload = await getCharacterEquipment(accessToken, decodeURIComponent(characterId));
    return NextResponse.json(payload);
  } catch {
    return NextResponse.json({ error: "Unable to load character equipment." }, { status: 502 });
  }
}
