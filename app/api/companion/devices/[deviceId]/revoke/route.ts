import { NextRequest, NextResponse } from "next/server";
import { requireUserJson } from "@/lib/auth";
import { getCompanionStore } from "@/lib/companion/store";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ deviceId: string }> }
) {
  const auth = await requireUserJson();
  if ("response" in auth) return auth.response;

  const limited = await rateLimit(`companion-revoke:${auth.user.id}:${getClientIp(request)}`, 20, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { deviceId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(deviceId)) {
    return NextResponse.json({ error: "Invalid device id." }, { status: 400 });
  }

  try {
    const revoked = await getCompanionStore().revokeDevice(auth.user.id, deviceId);
    if (!revoked) {
      return NextResponse.json({ error: "Device not found or already revoked." }, { status: 404 });
    }
    return NextResponse.json({ revoked: true, deviceId });
  } catch {
    return NextResponse.json({ error: "Unable to revoke device." }, { status: 500 });
  }
}
