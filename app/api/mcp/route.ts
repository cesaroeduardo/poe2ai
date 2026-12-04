import { env } from "@/lib/env";
import { withCors } from "@/lib/http/cors";
import { loadAccountIdentity } from "@/lib/identity";
import { handleMcpPost } from "@/lib/mcp/http";
import { wwwAuthenticate } from "@/lib/mcp/oauth/metadata";
import { getOauthStore } from "@/lib/mcp/oauth/supabase-store";
import { poeService } from "@/lib/poe/service";
import { getCompanionStore } from "@/lib/companion/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function unauthorized() {
  return withCors(
    new Response(JSON.stringify({ error: "invalid_token", error_description: "You need to login to continue" }), {
      status: 401,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "WWW-Authenticate": wwwAuthenticate(env.appUrl(), "invalid_token", "You need to login to continue")
      }
    })
  );
}

export function OPTIONS() {
  return withCors(new Response(null, { status: 204 }));
}

export function GET() {
  return unauthorized();
}

export function DELETE() {
  return withCors(new Response(null, { status: 405, headers: { Allow: "POST, OPTIONS" } }));
}

export async function POST(request: Request) {
  const response = await handleMcpPost(request, {
    appUrl: env.appUrl(),
    poe: poeService,
    loadIdentity: loadAccountIdentity,
    store: getOauthStore(),
    companion: getCompanionStore()
  });
  return withCors(response);
}
