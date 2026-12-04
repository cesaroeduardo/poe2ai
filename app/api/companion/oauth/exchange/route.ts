import { NextRequest, NextResponse } from "next/server";
import { exchangePublicGggCode } from "@/lib/companion/ggg-public-oauth";
import { companionOauthExchangeSchema } from "@/lib/companion/schemas";
import { getCompanionStore } from "@/lib/companion/store";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  const limited = await rateLimit(`companion-oauth:${getClientIp(request)}`, 10, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "Too many OAuth exchange attempts." }, { status: 429 });
  }

  const parsed = companionOauthExchangeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid OAuth exchange payload.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const { profile } = await exchangePublicGggCode({
      code: parsed.data.code,
      codeVerifier: parsed.data.codeVerifier,
      redirectUri: parsed.data.redirectUri
    });

    const gggAccountId = profile.uuid ?? null;
    const gggAccountName = profile.name ?? null;
    const store = getCompanionStore();
    const userId = gggAccountId ? await store.findUserIdByGggAccountId(gggAccountId) : null;

    if (!userId) {
      return NextResponse.json(
        {
          linked: false,
          needsLinkCode: true,
          gggAccount: { id: gggAccountId, name: gggAccountName },
          message:
            "GGG login succeeded, but no Luminarch account is connected to this GGG account yet. Generate a link code in the Luminarch dashboard and paste it in the Companion."
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const device = await store.createDeviceForUser({
      userId,
      deviceName: parsed.data.deviceName,
      appVersion: parsed.data.appVersion
    });

    return NextResponse.json(
      {
        linked: true,
        deviceId: device.deviceId,
        deviceToken: device.deviceToken,
        userId: device.userId,
        gggAccount: { id: gggAccountId, name: gggAccountName }
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "GGG OAuth exchange failed.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
