import { env } from "@/lib/env";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { mcpResourceUrl } from "@/lib/mcp/constants";
import { revokePresentedToken } from "@/lib/mcp/oauth/flow";
import { issuerFromAppUrl } from "@/lib/mcp/oauth/metadata";
import { corsHeaders } from "@/lib/http/cors";
import { oauthJson } from "@/lib/mcp/oauth/responses";
import { getOauthStore } from "@/lib/mcp/oauth/supabase-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function POST(request: Request) {
  const limited = await rateLimit(`mcp:revoke:${getClientIp(request)}`, 30, 60_000);
  if (!limited.ok) {
    return oauthJson({ error: "temporarily_unavailable", error_description: "Too many requests." }, 429);
  }

  const form = await request.formData().catch(() => null);
  const token = form?.get("token");
  if (typeof token === "string" && token) {
    await revokePresentedToken({
      token,
      issuer: issuerFromAppUrl(env.appUrl()),
      audience: mcpResourceUrl(env.appUrl()),
      store: getOauthStore()
    });
  }
  return new Response(null, { status: 200, headers: { "Cache-Control": "no-store", ...corsHeaders() } });
}
