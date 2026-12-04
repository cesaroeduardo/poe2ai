import { afterEach, describe, expect, it, vi } from "vitest";
import { GggApiError, requestGggApi } from "@/lib/ggg/client";
import { buildGggUserAgent, recordGggResponseCooldown, resetGggCooldowns } from "@/lib/ggg/policy";
import { GGG_CONTACT_EMAIL } from "@/lib/mcp/constants";
import { createPoeService } from "@/lib/poe/service";
import type { StoredGggConnection } from "@/lib/ggg/client";
import { resolveGptActionUserId } from "@/lib/auth";
import { safeNextPath } from "@/lib/http/safe-next";

const connection: StoredGggConnection = {
  id: "conn",
  user_id: "user-1",
  access_token_encrypted: "enc",
  refresh_token_encrypted: "enc-refresh",
  expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  scopes: ["account:profile"],
  ggg_account_name: "Exile",
  ggg_account_id: "ggg-1",
  connected_at: new Date().toISOString()
};

afterEach(() => {
  resetGggCooldowns();
  vi.unstubAllGlobals();
  delete process.env.MOCK_GGG_DATA;
});

describe("ggg policy", () => {
  it("builds the required user agent", () => {
    expect(buildGggUserAgent("client-123")).toBe(
      `OAuth client-123/0.1.0 (contact: ${GGG_CONTACT_EMAIL})`
    );
  });

  it("honours Retry-After and does not call GGG again during the cooldown", async () => {
    process.env.GGG_CLIENT_ID = "client-123";
    process.env.GGG_API_BASE_URL = "https://api.pathofexile.com";
    let calls = 0;
    let userAgent = "";
    vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
      calls += 1;
      userAgent = new Headers(init?.headers).get("user-agent") ?? "";
      return new Response("limited", { status: 429, headers: { "retry-after": "30" } });
    });

    await expect(requestGggApi("/profile", "token", undefined, { cooldownKey: "user-1:/profile" })).rejects.toMatchObject({
      status: 429
    });
    await expect(requestGggApi("/profile", "token", undefined, { cooldownKey: "user-1:/profile" })).rejects.toMatchObject({
      status: 429
    });
    expect(calls).toBe(1);
    expect(userAgent).toBe(`OAuth client-123/0.1.0 (contact: ${GGG_CONTACT_EMAIL})`);
  });

  it("cools down a non-401 4xx and refreshes a 401 only once", async () => {
    const headers = new Headers();
    recordGggResponseCooldown({ key: "four", status: 400, headers, now: Date.now() });
    process.env.GGG_CLIENT_ID = "client-123";
    process.env.GGG_API_BASE_URL = "https://api.pathofexile.com";
    let calls = 0;
    vi.stubGlobal("fetch", async () => {
      calls += 1;
      return new Response("bad", { status: 400 });
    });
    await expect(requestGggApi("/profile", "token", undefined, { cooldownKey: "four" })).rejects.toBeInstanceOf(GggApiError);
    expect(calls).toBe(0);

    let equipmentCalls = 0;
    const poe = createPoeService({
      getActiveConnection: async () => connection,
      getValidAccessToken: async () => "token",
      getAccountProfile: async () => ({ name: "Exile", uuid: "u", locale: "en", twitch: null }),
      getCharacters: async () => ({ characters: [] }),
      getCharacterEquipment: async () => {
        equipmentCalls += 1;
        throw new GggApiError("expired", 401, "GGG_UNAUTHORIZED");
      }
    });
    await expect(poe.getCharacterEquipment("user-1", "Hero")).rejects.toThrow(/expired or revoked/i);
    expect(equipmentCalls).toBe(2);
  });

  it("keeps the shared GPT action key tied to the caller-supplied user id", () => {
    expect(
      resolveGptActionUserId({
        authorizationHeader: "Bearer shared-key",
        expectedApiKey: "shared-key",
        userId: "someone-else"
      })
    ).toBe("someone-else");
    expect(
      resolveGptActionUserId({
        authorizationHeader: "Bearer wrong",
        expectedApiKey: "shared-key",
        userId: "someone-else"
      })
    ).toBeNull();
  });

  it("rejects open redirects", () => {
    expect(safeNextPath("/oauth/authorize?client_id=abc")).toBe("/oauth/authorize?client_id=abc");
    expect(safeNextPath("https://evil.example")).toBe("/dashboard");
    expect(safeNextPath("//evil.example")).toBe("/dashboard");
  });

  it("prepares manual upgrade context without a GGG connection", async () => {
    const poe = createPoeService({
      getActiveConnection: async () => null,
      getValidAccessToken: async () => "token",
      getAccountProfile: async () => ({ name: "Exile", uuid: "u", locale: "en", twitch: null }),
      getCharacters: async () => ({ characters: [] }),
      getCharacterEquipment: async () => ({ character: null })
    });
    const manual = await poe.prepareUpgradePath("user-1", {
      goal: "bossing",
      manualContext: { characterClass: "Monk" }
    });
    expect(manual.mode).toBe("manual");
    expect(manual.notes[0]).toBe("Manual mode: no connected GGG account data was fetched.");
    const disconnected = await poe.prepareUpgradePath("user-1", {
      goal: "bossing",
      characterId: "Hero"
    });
    expect(disconnected.notes[0]).toBe("Manual mode: the provided userId does not have an active GGG connection.");
  });
});
