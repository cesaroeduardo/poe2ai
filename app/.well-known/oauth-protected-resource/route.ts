import { env } from "@/lib/env";
import { protectedResourceMetadata } from "@/lib/mcp/oauth/metadata";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(protectedResourceMetadata(env.appUrl()), {
    headers: { "Cache-Control": "public, max-age=300" }
  });
}
