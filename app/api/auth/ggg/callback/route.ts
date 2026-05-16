import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { requireUserJson } from "@/lib/auth";
import { getAccountProfile, exchangeCodeForToken } from "@/lib/ggg/client";
import { encryptSecret } from "@/lib/crypto";
import { createServiceClient } from "@/lib/supabase/server";
import { oauthCallbackSchema } from "@/lib/schemas";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const auth = await requireUserJson();
  if ("response" in auth) {
    return NextResponse.redirect(new URL("/login?error=auth_required", env.appUrl()));
  }

  const limited = await rateLimit(`ggg-callback:${auth.user.id}:${getClientIp(request)}`, 20, 60_000);
  if (!limited.ok) {
    return NextResponse.redirect(new URL("/dashboard?ggg=rate_limited", env.appUrl()));
  }

  const parsed = oauthCallbackSchema.safeParse({
    code: request.nextUrl.searchParams.get("code"),
    state: request.nextUrl.searchParams.get("state")
  });

  if (!parsed.success) {
    return NextResponse.redirect(new URL("/dashboard?ggg=invalid_callback", env.appUrl()));
  }

  const supabase = createServiceClient();
  const { data: oauthState, error: stateError } = await supabase
    .from("oauth_states")
    .select("*")
    .eq("state", parsed.data.state)
    .eq("provider", "ggg")
    .eq("user_id", auth.user.id)
    .is("consumed_at", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();

  if (stateError || !oauthState?.code_verifier) {
    return NextResponse.redirect(new URL("/dashboard?ggg=invalid_state", env.appUrl()));
  }

  try {
    const token = await exchangeCodeForToken({
      code: parsed.data.code,
      codeVerifier: oauthState.code_verifier,
      scopes: env.gggScopes()
    });
    const profilePayload = await getAccountProfile(token.access_token).catch(() => null);
    const profile = profilePayload && "profile" in profilePayload ? profilePayload.profile : profilePayload;
    const scopes = token.scope?.split(/\s+/).filter(Boolean) ?? env.gggScopes();
    const expiresAt =
      typeof token.expires_in === "number"
        ? new Date(Date.now() + token.expires_in * 1000).toISOString()
        : null;

    await supabase
      .from("oauth_states")
      .update({ consumed_at: new Date().toISOString() })
      .eq("id", oauthState.id);

    await supabase
      .from("ggg_connections")
      .update({ disconnected_at: new Date().toISOString() })
      .eq("user_id", auth.user.id)
      .is("disconnected_at", null);

    const { error: insertError } = await supabase.from("ggg_connections").insert({
      user_id: auth.user.id,
      ggg_account_name: profile?.name ?? token.username ?? null,
      ggg_account_id: profile?.uuid ?? token.sub ?? null,
      access_token_encrypted: encryptSecret(token.access_token),
      refresh_token_encrypted: token.refresh_token ? encryptSecret(token.refresh_token) : null,
      expires_at: expiresAt,
      scopes
    });

    if (insertError) {
      throw insertError;
    }

    return NextResponse.redirect(new URL("/dashboard?ggg=connected", env.appUrl()));
  } catch {
    return NextResponse.redirect(new URL("/dashboard?ggg=failed", env.appUrl()));
  }
}
