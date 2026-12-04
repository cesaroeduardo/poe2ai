import { env } from "@/lib/env";
import { authorizationServerMetadata } from "@/lib/mcp/oauth/metadata";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(authorizationServerMetadata(env.appUrl()), {
    headers: { "Cache-Control": "public, max-age=300" }
  });
}
