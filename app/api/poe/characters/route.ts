import { NextRequest, NextResponse } from "next/server";
import { requireActionAuth } from "@/lib/auth";
import { getCharacters } from "@/lib/ggg/client";
import { getActiveConnection, getValidAccessToken } from "@/lib/ggg/tokens";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const auth = await requireActionAuth(request);
  if ("response" in auth) return auth.response;

  const limited = await rateLimit(`poe-characters:${auth.context.userId}:${getClientIp(request)}`, 60, 60_000);
  if (!limited.ok) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  try {
    const connection = await getActiveConnection(auth.context.userId);
    if (!connection) return NextResponse.json({ error: "GGG account is not connected." }, { status: 409 });

    const accessToken = await getValidAccessToken(connection);
    return NextResponse.json(await getCharacters(accessToken));
  } catch {
    return NextResponse.json({ error: "Unable to load Path of Exile characters." }, { status: 502 });
  }
}
