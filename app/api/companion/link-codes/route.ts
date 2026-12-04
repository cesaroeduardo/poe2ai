import { NextRequest, NextResponse } from "next/server";
import { requireUserJson } from "@/lib/auth";
import { getCompanionStore } from "@/lib/companion/store";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  const auth = await requireUserJson();
  if ("response" in auth) return auth.response;

  const limited = await rateLimit(`companion-link-code:${auth.user.id}:${getClientIp(request)}`, 10, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "Too many link code requests. Try again shortly." }, { status: 429 });
  }

  try {
    const result = await getCompanionStore().createLinkCode(auth.user.id);
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" }
    });
  } catch {
    return NextResponse.json({ error: "Unable to create companion link code." }, { status: 500 });
  }
}
