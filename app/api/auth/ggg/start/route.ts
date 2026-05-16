import { NextRequest, NextResponse } from "next/server";
import { buildAuthorizationUrl } from "@/lib/ggg/client";
import { generatePkcePair, generateState } from "@/lib/ggg/oauth";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { createServiceClient } from "@/lib/supabase/server";
import { requireUserJson } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const auth = await requireUserJson();
  if ("response" in auth) return auth.response;

  const limited = await rateLimit(`ggg-start:${auth.user.id}:${getClientIp(request)}`, 10, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "Too many OAuth attempts. Try again shortly." }, { status: 429 });
  }

  const state = generateState();
  const { codeVerifier, codeChallenge } = generatePkcePair();
  const supabase = createServiceClient();

  const { error } = await supabase.from("oauth_states").insert({
    user_id: auth.user.id,
    provider: "ggg",
    state,
    code_verifier: codeVerifier,
    expires_at: new Date(Date.now() + 5 * 60_000).toISOString()
  });

  if (error) {
    return NextResponse.json({ error: "Unable to start GGG OAuth flow." }, { status: 500 });
  }

  return NextResponse.redirect(buildAuthorizationUrl({ state, codeChallenge }));
}
