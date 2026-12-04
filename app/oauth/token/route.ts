import { env } from "@/lib/env";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { loadAccountIdentity } from "@/lib/identity";
import { mcpResourceUrl } from "@/lib/mcp/constants";
import { OauthError } from "@/lib/mcp/oauth/clients";
import { exchangeAuthorizationCode, exchangeRefreshToken } from "@/lib/mcp/oauth/flow";
import { issuerFromAppUrl } from "@/lib/mcp/oauth/metadata";
import { corsHeaders } from "@/lib/http/cors";
import { oauthErrorResponse, oauthJson } from "@/lib/mcp/oauth/responses";
import { getOauthStore } from "@/lib/mcp/oauth/supabase-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function POST(request: Request) {
  const limited = await rateLimit(`mcp:token:${getClientIp(request)}`, 30, 60_000);
  if (!limited.ok) {
    return oauthJson({ error: "temporarily_unavailable", error_description: "Too many requests." }, 429);
  }

  const form = await request.formData().catch(() => null);
  if (!form) {
    return oauthJson({ error: "invalid_request", error_description: "Expected form data." }, 400);
  }

  const grant = form.get("grant_type");
  const input = {
    form,
    issuer: issuerFromAppUrl(env.appUrl()),
    configuredResource: mcpResourceUrl(env.appUrl()),
    store: getOauthStore(),
    loadIdentity: async (userId: string) => {
      const identity = await loadAccountIdentity(userId);
      return { email: identity.email, emailVerified: identity.emailVerified };
    }
  };

  try {
    if (grant === "authorization_code") return oauthJson(await exchangeAuthorizationCode(input));
    if (grant === "refresh_token") return oauthJson(await exchangeRefreshToken(input));
    throw new OauthError("unsupported_grant_type", "grant_type is not supported.");
  } catch (error) {
    return oauthErrorResponse(error);
  }
}
