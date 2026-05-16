import { NextRequest, NextResponse } from "next/server";
import { requireActionAuth } from "@/lib/auth";
import { getAccountProfile } from "@/lib/ggg/client";
import { getActiveConnection, getValidAccessToken } from "@/lib/ggg/tokens";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const auth = await requireActionAuth(request);
  if ("response" in auth) return auth.response;

  const limited = await rateLimit(`poe-me:${auth.context.userId}:${getClientIp(request)}`, 60, 60_000);
  if (!limited.ok) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  try {
    const connection = await getActiveConnection(auth.context.userId);
    if (!connection) return NextResponse.json({ connected: false });

    const accessToken = await getValidAccessToken(connection);
    const profilePayload = await getAccountProfile(accessToken);
    const profile = "profile" in profilePayload ? profilePayload.profile : profilePayload;

    return NextResponse.json({
      connected: true,
      account: {
        name: profile?.name ?? connection.ggg_account_name,
        id: profile?.uuid ?? connection.ggg_account_id,
        locale: profile?.locale ?? null,
        scopes: connection.scopes
      }
    });
  } catch {
    return NextResponse.json({ error: "Unable to load Path of Exile account." }, { status: 502 });
  }
}
