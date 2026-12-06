import { beforeAll, describe, expect, it } from "vitest";
import { GGG_THIRD_PARTY_NOTICE } from "@/lib/mcp/constants";
import { MCP_SERVER_INSTRUCTIONS } from "@/lib/mcp/instructions";
import { handleMcpPost, type McpRuntime } from "@/lib/mcp/http";
import { createMemoryOauthStore } from "@/lib/mcp/oauth/store";
import { issueTokenSet } from "@/lib/mcp/oauth/tokens";
import { createMemoryCompanionStore, type CompanionStore } from "@/lib/companion/store";
import type { PoeService } from "@/lib/poe/service";
import { getPublicSystemPrompt } from "@/lib/mcp/public-system-prompt";
import { locales } from "@/lib/i18n";

const issuer = "http://localhost:3000";
const resource = `${issuer}/api/mcp`;

beforeAll(() => {
  process.env.ENCRYPTION_KEY = "test-encryption-key";
});

function runtime(
  overrides?: Partial<PoeService> & { seen?: { userId?: string; input?: unknown }; companion?: CompanionStore }
): McpRuntime {
  const seen = overrides?.seen ?? {};
  const poe = {
    async getAccountSummary(userId: string) {
      seen.userId = userId;
      return { connected: false };
    },
    async listCharacters(userId: string) {
      seen.userId = userId;
      return { characters: [{ name: "Hero" }] };
    },
    async getCharacterEquipment(userId: string) {
      seen.userId = userId;
      return { character: { name: "Hero", access_token: "should-not-be-here" } };
    },
    async prepareUpgradePath(userId: string, input: unknown) {
      seen.userId = userId;
      seen.input = input;
      return {
        mode: "manual" as const,
        character: null,
        detectedProblems: [],
        upgradePriorities: [],
        marketQueriesSuggested: [],
        poeNinjaComparisonsSuggested: [],
        confidence: "low" as const,
        notes: ["Manual mode: no connected GGG account data was fetched."]
      };
    },
    ...overrides
  };
  return {
    appUrl: issuer,
    poe: poe as PoeService,
    loadIdentity: async () => ({
      id: "identity-must-not-replace-token",
      email: "user@example.com",
      emailVerified: true,
      displayName: "Duda"
    }),
    store: createMemoryOauthStore(),
    companion: overrides?.companion ?? createMemoryCompanionStore(),
    limit: async () => ({ ok: true })
  };
}

async function post(body: unknown, current: McpRuntime, authorization?: string) {
  const headers = new Headers({
    "content-type": "application/json",
    accept: "application/json, text/event-stream"
  });
  if (authorization) headers.set("authorization", authorization);
  return handleMcpPost(
    new Request(`${issuer}/api/mcp`, { method: "POST", headers, body: JSON.stringify(body) }),
    current
  );
}

async function token(store: McpRuntime["store"], subject = "user-a") {
  const issued = await issueTokenSet({
    issuer,
    subject,
    audience: resource,
    clientId: "cid",
    scope: "luminarch:read openid email profile"
  });
  return issued.accessToken;
}

describe("mcp tools", () => {
  it("keeps server instructions short and includes the third-party notice", () => {
    expect(MCP_SERVER_INSTRUCTIONS.length).toBeLessThanOrEqual(512);
    expect(MCP_SERVER_INSTRUCTIONS).toContain(GGG_THIRD_PARTY_NOTICE);
    expect(MCP_SERVER_INSTRUCTIONS).toContain("manualContext");
    expect(MCP_SERVER_INSTRUCTIONS).toContain("POESESSID");
  });

  it("advertises server metadata and icons on initialize", async () => {
    const response = await post(
      {
        jsonrpc: "2.0",
        id: 0,
        method: "initialize",
        params: {
          protocolVersion: "2025-11-25",
          capabilities: {},
          clientInfo: { name: "test-client", version: "1.0.0" }
        }
      },
      runtime()
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.result.serverInfo.name).toBe("luminarch");
    expect(body.result.serverInfo.title).toBe("Luminarch");
    expect(body.result.serverInfo.websiteUrl).toBe(issuer);
    expect(body.result.serverInfo.icons).toEqual([
      { src: `${issuer}/icon.png`, mimeType: "image/png", sizes: ["512x512"] },
      { src: `${issuer}/images/favicon.png`, mimeType: "image/png", sizes: ["141x141"] }
    ]);
  });

  it("marks tools read-only and does not accept a caller user id", async () => {
    const response = await post({ jsonrpc: "2.0", id: 1, method: "tools/list" }, runtime());
    expect(response.status).toBe(200);
    const body = await response.json();
    const tools = body.result.tools as Array<{
      name: string;
      annotations: { readOnlyHint?: boolean; destructiveHint?: boolean; openWorldHint?: boolean };
      inputSchema: { properties?: Record<string, unknown> };
    }>;
    expect(tools.map((tool) => tool.name)).toEqual([
      "get_profile",
      "get_account_status",
      "list_characters",
      "get_character_equipment",
      "prepare_upgrade_path",
      "get_companion_context",
      "get_catalog_area",
      "parse_item_text",
      "list_companion_characters",
      "get_companion_gear",
      "get_league_economy",
      "price_check_item",
      "build_poe2_regex",
      "check_waystone_mods",
      "parse_poe2_build_file",
      "get_craft_mod_pool",
      "simulate_craft_odds"
    ]);
    for (const tool of tools) {
      expect(tool.annotations.readOnlyHint).toBe(true);
      expect(tool.annotations.destructiveHint).toBe(false);
      expect(tool.annotations.openWorldHint).toBe(false);
      expect(tool.inputSchema.properties?.userId).toBeUndefined();
    }
  });

  it("documents every discoverable tool in the copied system prompt", async () => {
    const response = await post({ jsonrpc: "2.0", id: 1, method: "tools/list" }, runtime());
    expect(response.status).toBe(200);
    const { result } = await response.json();
    const names = result.tools.map((tool: { name: string }) => tool.name).sort();
    for (const locale of locales) {
      const prompt = getPublicSystemPrompt(locale);
      const referencedTools = [...new Set(prompt.match(/\b[a-z0-9]+(?:_[a-z0-9]+)+\b/g))].sort();
      expect(referencedTools).toEqual(names);
      expect(prompt).toContain(GGG_THIRD_PARTY_NOTICE);
      expect(prompt).toContain("manualContext");
    }
  });

  it("returns a linking challenge when tools/call has no token", async () => {
    const response = await post(
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "get_account_status", arguments: {} } },
      runtime()
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.result.isError).toBe(true);
    expect(String(body.result._meta["mcp/www_authenticate"])).toContain('error="invalid_token"');
    expect(String(body.result._meta["mcp/www_authenticate"])).toContain("oauth-protected-resource");
  });

  it("uses the token subject and ignores a model-supplied user id", async () => {
    const seen: { userId?: string; input?: { userId?: string; manualContext?: { characterClass?: string } } } = {};
    const current = runtime({ seen });
    const accessToken = await token(current.store);
    const profile = await post(
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "get_profile", arguments: { userId: "victim" } } },
      current,
      `Bearer ${accessToken}`
    );
    const profileBody = await profile.json();
    expect(profileBody.result.structuredContent.id).toBe("user-a");
    expect(profileBody.result.structuredContent.email).toBe("user@example.com");

    const upgrade = await post(
      {
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: {
          name: "prepare_upgrade_path",
          arguments: { userId: "victim", goal: "mapping", manualContext: { characterClass: "Witch" } }
        }
      },
      current,
      `Bearer ${accessToken}`
    );
    const upgradeBody = await upgrade.json();
    expect(upgrade.status).toBe(200);
    expect(upgradeBody.result.isError).toBeUndefined();
    expect(seen.userId).toBe("user-a");
    expect(seen.input?.userId).toBeUndefined();
    expect(seen.input?.manualContext?.characterClass).toBe("Witch");
    expect(upgradeBody.result.structuredContent.mode).toBe("manual");
  });

  it("rejects an invalid bearer token", async () => {
    const response = await post(
      { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "list_characters", arguments: {} } },
      runtime(),
      "Bearer not-a-token"
    );
    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toContain("invalid_token");
  });
});
