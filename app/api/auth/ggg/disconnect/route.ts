import { NextRequest, NextResponse } from "next/server";
import { requireUserJson } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  const auth = await requireUserJson();
  if ("response" in auth) return auth.response;

  const limited = await rateLimit(`ggg-disconnect:${auth.user.id}:${getClientIp(request)}`, 20, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429 });
  }

  const supabase = createServiceClient();
  const { error } = await supabase
    .from("ggg_connections")
    .update({
      disconnected_at: new Date().toISOString(),
      access_token_encrypted: "",
      refresh_token_encrypted: null
    })
    .eq("user_id", auth.user.id)
    .is("disconnected_at", null);

  if (error) {
    return NextResponse.json({ error: "Unable to disconnect GGG account." }, { status: 500 });
  }

  return NextResponse.json({ disconnected: true });
}
