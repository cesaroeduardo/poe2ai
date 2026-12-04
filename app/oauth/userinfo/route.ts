import { env } from "@/lib/env";
import { loadAccountIdentity } from "@/lib/identity";
import { mcpResourceUrl } from "@/lib/mcp/constants";
import { issuerFromAppUrl, wwwAuthenticate } from "@/lib/mcp/oauth/metadata";
import { oauthJson } from "@/lib/mcp/oauth/responses";
import { getOauthStore } from "@/lib/mcp/oauth/supabase-store";
import { verifyAccessToken } from "@/lib/mcp/oauth/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const header = request.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!token) {
    return oauthJson({ error: "invalid_token", error_description: "You need to login to continue" }, 401, {
      "WWW-Authenticate": wwwAuthenticate(env.appUrl(), "invalid_token", "You need to login to continue")
    });
  }

  try {
    const auth = await verifyAccessToken(token, {
      issuer: issuerFromAppUrl(env.appUrl()),
      audience: mcpResourceUrl(env.appUrl()),
      store: getOauthStore()
    });
    const userId = auth.extra?.userId;
    if (typeof userId !== "string") {
      throw new Error("Missing subject");
    }
    const identity = await loadAccountIdentity(userId);
    const body: Record<string, unknown> = { sub: userId };
    if (auth.scopes.includes("email") && identity.email) {
      body.email = identity.email;
      body.email_verified = identity.emailVerified;
    }
    if (auth.scopes.includes("profile") && identity.displayName) {
      body.name = identity.displayName;
    }
    return oauthJson(body);
  } catch {
    return oauthJson({ error: "invalid_token", error_description: "You need to login to continue" }, 401, {
      "WWW-Authenticate": wwwAuthenticate(env.appUrl(), "invalid_token", "You need to login to continue")
    });
  }
}
