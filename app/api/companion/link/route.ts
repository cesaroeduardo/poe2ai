import { NextRequest, NextResponse } from "next/server";
import { linkDeviceSchema } from "@/lib/companion/schemas";
import { getCompanionStore } from "@/lib/companion/store";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  const limited = await rateLimit(`companion-link:${getClientIp(request)}`, 10, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "Too many link attempts. Wait a minute and try again." }, { status: 429 });
  }

  const parsed = linkDeviceSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid link request.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const linked = await getCompanionStore().consumeLinkCodeAndCreateDevice(parsed.data);
    if (!linked) {
      return NextResponse.json({ error: "Link code is invalid, expired, or already used." }, { status: 401 });
    }

    return NextResponse.json(
      {
        deviceId: linked.deviceId,
        deviceToken: linked.deviceToken,
        userId: linked.userId
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ error: "Unable to link companion device." }, { status: 500 });
  }
}
