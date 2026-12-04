import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { registerDynamicClient } from "@/lib/mcp/oauth/clients";
import { corsHeaders } from "@/lib/http/cors";
import { oauthErrorResponse, oauthJson } from "@/lib/mcp/oauth/responses";
import { getOauthStore } from "@/lib/mcp/oauth/supabase-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function POST(request: Request) {
  const limited = await rateLimit(`mcp:register:${getClientIp(request)}`, 10, 60_000);
  if (!limited.ok) {
    return oauthJson({ error: "temporarily_unavailable", error_description: "Too many requests." }, 429);
  }

  try {
    const body = await request.json();
    const client = await registerDynamicClient(body, getOauthStore());
    return oauthJson(
      {
        client_id: client.clientId,
        client_name: client.clientName,
        redirect_uris: client.redirectUris,
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
        scope: client.scope
      },
      201
    );
  } catch (error) {
    return oauthErrorResponse(error);
  }
}
