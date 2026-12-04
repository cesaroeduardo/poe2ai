import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { mcpResourceUrl } from "@/lib/mcp/constants";
import { OauthError } from "@/lib/mcp/oauth/clients";
import { authorizationRedirect, createAuthorizationCode, readConsentToken } from "@/lib/mcp/oauth/flow";
import { issuerFromAppUrl } from "@/lib/mcp/oauth/metadata";
import { getOauthStore } from "@/lib/mcp/oauth/supabase-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limited = await rateLimit(`mcp:authorize:${getClientIp(request)}`, 20, 60_000);
  if (!limited.ok) {
    return NextResponse.redirect(new URL("/oauth/error?error=temporarily_unavailable&error_description=Too+many+requests.", env.appUrl()));
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login", env.appUrl()));
  }

  const form = await request.formData();
  const consent = form.get("consent");
  const decision = form.get("decision");
  const payload = typeof consent === "string" ? readConsentToken(consent, user.id) : null;
  if (!payload) {
    return NextResponse.redirect(
      new URL("/oauth/error?error=invalid_request&error_description=The+consent+form+expired.+Start+the+connection+again.", env.appUrl())
    );
  }

  const issuer = issuerFromAppUrl(env.appUrl());
  if (decision !== "approve") {
    return NextResponse.redirect(
      authorizationRedirect({
        redirectUri: payload.redirectUri,
        issuer,
        state: payload.state,
        error: "access_denied",
        description: "The account owner denied the request."
      })
    );
  }

  try {
    const location = await createAuthorizationCode({
      userId: user.id,
      request: payload,
      configuredResource: mcpResourceUrl(env.appUrl()),
      issuer,
      store: getOauthStore()
    });
    return NextResponse.redirect(location);
  } catch (error) {
    const code = error instanceof OauthError ? error.oauthError : "server_error";
    const description = error instanceof OauthError ? error.message : "Authorization failed.";
    return NextResponse.redirect(
      authorizationRedirect({
        redirectUri: payload.redirectUri,
        issuer,
        state: payload.state,
        error: code,
        description
      })
    );
  }
}
