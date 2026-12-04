import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { REQUIRED_TOOL_SCOPE, mcpResourceUrl } from "@/lib/mcp/constants";
import { createLuminarchMcpServer } from "@/lib/mcp/server";
import { issuerFromAppUrl, wwwAuthenticate } from "@/lib/mcp/oauth/metadata";
import { verifyAccessToken } from "@/lib/mcp/oauth/tokens";
import type { OauthStore } from "@/lib/mcp/oauth/store";
import type { AccountIdentity } from "@/lib/identity";
import type { PoeService } from "@/lib/poe/service";
import type { CompanionStore } from "@/lib/companion/store";

const DISCOVERY_METHODS = new Set(["initialize", "ping", "tools/list", "resources/list", "prompts/list"]);

export type McpRuntime = {
  appUrl: string;
  poe: PoeService;
  loadIdentity: (userId: string) => Promise<AccountIdentity>;
  store: OauthStore;
  companion?: CompanionStore;
  limit?: (key: string, limit: number, windowMs: number) => Promise<{ ok: boolean }>;
};

function jsonRpcError(status: number, message: string, headers: Record<string, string>) {
  return new Response(JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message }, id: null }), {
    status,
    headers: { "Content-Type": "application/json", ...headers }
  });
}

function methodsOf(body: unknown) {
  const messages = Array.isArray(body) ? body : [body];
  return messages.flatMap((message) => {
    if (!message || typeof message !== "object" || !("method" in message)) return [];
    const method = (message as { method?: unknown }).method;
    return typeof method === "string" ? [method] : [];
  });
}

function bearer(header: string | null) {
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  return token || null;
}

export async function handleMcpPost(request: Request, runtime: McpRuntime) {
  const appUrl = runtime.appUrl.replace(/\/+$/, "");
  const resource = mcpResourceUrl(appUrl);
  const unauthorized = (error: "invalid_token" | "insufficient_scope", description: string) =>
    jsonRpcError(401, description, {
      "WWW-Authenticate": wwwAuthenticate(appUrl, error, description),
      "Cache-Control": "no-store"
    });

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return jsonRpcError(415, "Content-Type must be application/json", {});
  }

  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return jsonRpcError(400, "Request body must be JSON", {});
  }

  const methods = methodsOf(parsed);
  const toolCall = methods.includes("tools/call");
  const protectedMethod = methods.some((method) => !DISCOVERY_METHODS.has(method) && !method.startsWith("notifications/"));
  const token = bearer(request.headers.get("authorization"));
  let authInfo: AuthInfo | undefined;

  if (request.headers.get("authorization") && !token) {
    return unauthorized("invalid_token", "You need to login to continue");
  }

  if (token) {
    try {
      authInfo = await verifyAccessToken(token, {
        issuer: issuerFromAppUrl(appUrl),
        audience: resource,
        store: runtime.store
      });
    } catch {
      return unauthorized("invalid_token", "You need to login to continue");
    }
    if (toolCall && !authInfo.scopes.includes(REQUIRED_TOOL_SCOPE)) {
      return unauthorized("insufficient_scope", "The luminarch:read scope is required");
    }
  } else if (protectedMethod && !toolCall) {
    return unauthorized("invalid_token", "You need to login to continue");
  } else if (toolCall && methods.some((method) => method !== "tools/call" && !DISCOVERY_METHODS.has(method) && !method.startsWith("notifications/"))) {
    return unauthorized("invalid_token", "You need to login to continue");
  }

  const server = createLuminarchMcpServer({
    appUrl,
    poe: runtime.poe,
    loadIdentity: runtime.loadIdentity,
    companion: runtime.companion,
    limit: runtime.limit
  });
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request, { parsedBody: parsed, authInfo });
  } finally {
    await server.close().catch(() => undefined);
  }
}
