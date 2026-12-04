import { NextRequest, NextResponse } from "next/server";
import { requireCompanionDevice } from "@/lib/companion/auth";
import { companionSyncSchema } from "@/lib/companion/schemas";
import { getCompanionStore } from "@/lib/companion/store";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  const store = getCompanionStore();
  const auth = await requireCompanionDevice(request, store);
  if ("response" in auth) return auth.response;

  const limited = await rateLimit(`companion-sync:${auth.device.deviceId}`, 120, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "Sync rate limit exceeded." }, { status: 429 });
  }

  const parsed = companionSyncSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid sync payload.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await store.applySyncBatch({
      device: auth.device,
      body: parsed.data
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Unable to process companion sync batch." }, { status: 500 });
  }
}
