import { createHash } from "crypto";

export function oauthSigningKey() {
  const material = process.env.MCP_OAUTH_JWT_SECRET || process.env.ENCRYPTION_KEY;
  if (!material) {
    throw new Error("Missing MCP_OAUTH_JWT_SECRET or ENCRYPTION_KEY");
  }
  return createHash("sha256").update(`luminarch-mcp-oauth-v1:${material}`).digest();
}
