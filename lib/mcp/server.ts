import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { APP_VERSION, REQUIRED_TOOL_SCOPE } from "@/lib/mcp/constants";
import { MCP_SERVER_INSTRUCTIONS } from "@/lib/mcp/instructions";
import { wwwAuthenticate } from "@/lib/mcp/oauth/metadata";
import type { AccountIdentity } from "@/lib/identity";
import type { PoeService } from "@/lib/poe/service";
import { upgradePathSchema } from "@/lib/schemas";
import { getCatalogAreaDetail } from "@/lib/catalog/store";
import { parseCopiedItemText } from "@/lib/catalog/item-parser";
import { COMPANION_SLOTS } from "@/lib/catalog/types";
import { getCompanionStore, type CompanionStore } from "@/lib/companion/store";
import {
  getLeagueEconomy,
  NINJA_ECONOMY_TYPES,
  priceCheckPoe2Item
} from "@/lib/poe2/economy";
import { parseDotBuildContent } from "@/lib/poe2/dotbuild";
import { calculateCraftOdds, getModPoolForCategory } from "@/lib/poe2/craft-sim";
import { buildPoe2Regex, POE2_REGEX_PRESETS } from "@/lib/poe2/regex";
import { checkWaystoneText } from "@/lib/poe2/waystone";

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false
} as const;

const OAUTH_SCOPES = [REQUIRED_TOOL_SCOPE, "openid", "email", "profile"];

type Limiter = (key: string, limit: number, windowMs: number) => Promise<{ ok: boolean }>;

type ToolExtra = {
  authInfo?: AuthInfo;
};

async function defaultLimiter(key: string, limit: number, windowMs: number) {
  const mod = await import("@/lib/rate-limit");
  return mod.rateLimit(key, limit, windowMs);
}

function authFailure(appUrl: string, error: "invalid_token" | "insufficient_scope"): CallToolResult {
  return {
    isError: true as const,
    content: [
      {
        type: "text" as const,
        text:
          error === "insufficient_scope"
            ? "This connection is missing the luminarch:read scope. Reconnect Luminarch and approve account access."
            : "Authentication required. Connect your Luminarch account to continue."
      }
    ],
    _meta: {
      "mcp/www_authenticate": wwwAuthenticate(
        appUrl,
        error,
        error === "insufficient_scope" ? "The luminarch:read scope is required" : "You need to login to continue"
      )
    }
  };
}

function requireUser(extra: ToolExtra, appUrl: string): { userId: string } | { error: CallToolResult } {
  const userId = extra.authInfo?.extra?.userId;
  if (!extra.authInfo || typeof userId !== "string" || !userId.trim()) {
    return { error: authFailure(appUrl, "invalid_token") };
  }
  if (!extra.authInfo.scopes.includes(REQUIRED_TOOL_SCOPE)) {
    return { error: authFailure(appUrl, "insufficient_scope") };
  }
  return { userId };
}

function textResult(text: string, structuredContent: Record<string, unknown>): CallToolResult {
  return {
    content: [{ type: "text" as const, text }],
    structuredContent
  };
}

function toolError(message: string): CallToolResult {
  return {
    isError: true as const,
    content: [{ type: "text" as const, text: message }]
  };
}

export function createLuminarchMcpServer(options: {
  appUrl: string;
  poe: PoeService;
  loadIdentity: (userId: string) => Promise<AccountIdentity>;
  companion?: CompanionStore;
  limit?: Limiter;
}) {
  const limit = options.limit ?? defaultLimiter;
  const companion = options.companion ?? getCompanionStore();
  const appUrl = options.appUrl.replace(/\/+$/, "");
  const server = new McpServer(
    {
      name: "luminarch",
      title: "Luminarch",
      version: APP_VERSION,
      description: "Path of Exile 2 build, gear, crafting, economy & live companion assistant.",
      websiteUrl: appUrl,
      icons: [
        {
          src: `${appUrl}/icon.png`,
          mimeType: "image/png",
          sizes: ["512x512"]
        },
        {
          src: `${appUrl}/images/favicon.png`,
          mimeType: "image/png",
          sizes: ["141x141"]
        }
      ]
    },
    { instructions: MCP_SERVER_INSTRUCTIONS }
  );

  const securitySchemes = [{ type: "oauth2", scopes: OAUTH_SCOPES }];

  server.registerTool(
    "get_profile",
    {
      title: "Get Luminarch profile",
      description:
        "Use this when you need the stable Luminarch profile for the signed-in connection. Returns only that connection. The id does not change across token refresh or reconnection. Do not pass a user id.",
      inputSchema: {},
      outputSchema: {
        id: z.string().min(1),
        name: z.string().optional(),
        email: z.string().optional(),
        nickname: z.string().optional()
      },
      annotations: READ_ONLY,
      _meta: {
        securitySchemes,
        "openai/profile": true
      }
    },
    async (_args, extra) => {
      const auth = requireUser(extra, appUrl);
      if ("error" in auth) return auth.error;
      const limited = await limit(`mcp:get_profile:${auth.userId}`, 60, 60_000);
      if (!limited.ok) return toolError("Too many requests. Wait a moment and try again.");

      const identity = await options.loadIdentity(auth.userId);
      let nickname: string | undefined;
      try {
        const summary = await options.poe.getAccountSummary(auth.userId);
        if (summary.connected && summary.account?.name) nickname = summary.account.name;
      } catch {
        nickname = undefined;
      }

      const profile: { id: string; name?: string; email?: string; nickname?: string } = { id: auth.userId };
      if (identity.displayName) profile.name = identity.displayName;
      else if (nickname) profile.name = nickname;
      if (identity.email) profile.email = identity.email;
      if (nickname) profile.nickname = nickname;

      return {
        content: [{ type: "text" as const, text: JSON.stringify(profile) }],
        structuredContent: profile
      };
    }
  );

  server.registerTool(
    "get_account_status",
    {
      title: "Get GGG account status",
      description:
        "Use this when you need to know whether the signed-in Luminarch user has connected Grinding Gear Games, and to read the safe account summary. Never returns OAuth tokens. Do not pass a user id. If connected is false, continue with prepare_upgrade_path manualContext.",
      inputSchema: {},
      outputSchema: {
        connected: z.boolean(),
        account: z
          .object({
            name: z.string().nullable(),
            id: z.string().nullable(),
            locale: z.string().nullable(),
            scopes: z.array(z.string()).nullable()
          })
          .optional()
      },
      annotations: READ_ONLY,
      _meta: { securitySchemes }
    },
    async (_args, extra) => {
      const auth = requireUser(extra, appUrl);
      if ("error" in auth) return auth.error;
      const limited = await limit(`mcp:get_account_status:${auth.userId}`, 60, 60_000);
      if (!limited.ok) return toolError("Too many requests. Wait a moment and try again.");
      try {
        const summary = await options.poe.getAccountSummary(auth.userId);
        const text = summary.connected
          ? `GGG account connected${summary.account?.name ? `: ${summary.account.name}` : ""}.`
          : "GGG account is not connected. Ask the user to connect it in the Luminarch dashboard, or continue with prepare_upgrade_path manualContext.";
        return textResult(text, summary);
      } catch (error) {
        return toolError(error instanceof Error ? error.message : "Unable to load the GGG account.");
      }
    }
  );

  server.registerTool(
    "list_characters",
    {
      title: "List PoE2 characters",
      description:
        "Use this when the signed-in user wants their Path of Exile 2 character list from the official GGG account API. Requires a connected GGG account. Do not pass a user id. Character names from this list are the characterId values for get_character_equipment and prepare_upgrade_path.",
      inputSchema: {},
      outputSchema: {
        characters: z.array(z.any())
      },
      annotations: READ_ONLY,
      _meta: { securitySchemes }
    },
    async (_args, extra) => {
      const auth = requireUser(extra, appUrl);
      if ("error" in auth) return auth.error;
      const limited = await limit(`mcp:list_characters:${auth.userId}`, 60, 60_000);
      if (!limited.ok) return toolError("Too many requests. Wait a moment and try again.");
      try {
        const payload = await options.poe.listCharacters(auth.userId);
        const characters =
          payload && typeof payload === "object" && "characters" in payload && Array.isArray(payload.characters)
            ? payload.characters
            : [];
        return textResult(`Found ${characters.length} Path of Exile 2 characters.`, { characters });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unable to load characters.";
        if (message.includes("not connected")) {
          return toolError("GGG account is not connected. Connect it in the Luminarch dashboard, or use prepare_upgrade_path with manualContext.");
        }
        return toolError(message);
      }
    }
  );

  server.registerTool(
    "get_character_equipment",
    {
      title: "Get character equipment",
      description:
        "Use this when you need official equipment and build data for one Path of Exile 2 character owned by the signed-in user. Pass characterName from list_characters. Do not pass a user id. Do not use this for another person's account.",
      inputSchema: {
        characterName: z
          .string()
          .min(1)
          .max(200)
          .describe("GGG character name returned by list_characters. This is the character name, not an internal id.")
      },
      outputSchema: {
        character: z.any()
      },
      annotations: READ_ONLY,
      _meta: { securitySchemes }
    },
    async ({ characterName }, extra) => {
      const auth = requireUser(extra, appUrl);
      if ("error" in auth) return auth.error;
      const limited = await limit(`mcp:get_character_equipment:${auth.userId}`, 60, 60_000);
      if (!limited.ok) return toolError("Too many requests. Wait a moment and try again.");
      try {
        const payload = await options.poe.getCharacterEquipment(auth.userId, characterName);
        const character =
          payload && typeof payload === "object" && "character" in payload ? payload.character : payload;
        return textResult(`Loaded equipment for ${characterName}.`, { character });
      } catch (error) {
        return toolError(error instanceof Error ? error.message : "Unable to load character equipment.");
      }
    }
  );

  server.registerTool(
    "prepare_upgrade_path",
    {
      title: "Prepare upgrade path",
      description:
        "Use this before giving build or upgrade advice. Connected mode: pass characterId from list_characters for the signed-in user. Manual mode: omit characterId and send manualContext when GGG is not connected. manualContext may include class, ascendancy, level, main skill, gear, defenses, resistances, current content, and notes. Shadow (Assassin, Infiltrator) and Duelist (Knight, Master of Arms) are the new classes; Infiltrator is a Shadow ascendancy, not a base class. Their passive-tree starts and ascendancy nodes are in GGG's official 1.0.0 tree export (grindinggear/poe2-skilltree-export, tag 1.0.0, a preview published on 11 Dec 2026); GGG's export spells the ascendancy Master at Arms. Do not pass a user id. This prepares data for your analysis and does not change the account.",
      inputSchema: {
        characterId: upgradePathSchema.shape.characterId.describe(
          "GGG character name from list_characters. Omit it to use manualContext."
        ),
        budget: upgradePathSchema.shape.budget.describe("Optional currency budget, in the user's own words."),
        goal: upgradePathSchema.shape.goal.describe("What the user wants the character to do next."),
        league: upgradePathSchema.shape.league.describe("League name, if the user gave one."),
        manualContext: upgradePathSchema.shape.manualContext.describe(
          "Scenario supplied by the user when GGG is not connected. Do not invent gear the user did not provide."
        )
      },
      outputSchema: {
        mode: z.enum(["connected", "manual"]),
        character: z.any(),
        detectedProblems: z.array(z.any()),
        upgradePriorities: z.array(z.any()),
        marketQueriesSuggested: z.array(z.any()),
        poeNinjaComparisonsSuggested: z.array(z.any()),
        confidence: z.enum(["low", "medium", "high"]),
        notes: z.array(z.string())
      },
      annotations: READ_ONLY,
      _meta: { securitySchemes }
    },
    async (args, extra) => {
      const auth = requireUser(extra, appUrl);
      if ("error" in auth) return auth.error;
      const limited = await limit(`mcp:prepare_upgrade_path:${auth.userId}`, 30, 60_000);
      if (!limited.ok) return toolError("Too many requests. Wait a moment and try again.");
      try {
        const result = await options.poe.prepareUpgradePath(auth.userId, args);
        const summary =
          result.mode === "connected"
            ? "Prepared connected-account character data for upgrade analysis."
            : "Prepared manual upgrade context. Ask for any missing class, skill, gear, defense, and budget details before giving confident advice.";
        return textResult(summary, result);
      } catch (error) {
        return toolError(error instanceof Error ? error.message : "Unable to prepare upgrade-path analysis.");
      }
    }
  );

  server.registerTool(
    "get_companion_context",
    {
      title: "Get companion campaign context",
      description:
        "Use this when the player asks about quests, what to do next, current area, or permanent campaign bonuses. Returns the latest area reported by Luminarch Companion, guide steps, next steps, and permanent bonuses. Do not pass a user id. If area is null or stale is true, ask the player which area they are in and call get_catalog_area.",
      inputSchema: {},
      outputSchema: {
        area: z.any().nullable(),
        guideSteps: z.array(z.any()),
        bonuses: z.array(z.any()),
        nextSteps: z.array(z.any()),
        activeCharacter: z.any().nullable(),
        source: z.literal("companion"),
        stale: z.boolean(),
        catalogVersion: z.string(),
        note: z.string().optional()
      },
      annotations: READ_ONLY,
      _meta: { securitySchemes }
    },
    async (_args, extra) => {
      const auth = requireUser(extra, appUrl);
      if ("error" in auth) return auth.error;
      const limited = await limit(`mcp:get_companion_context:${auth.userId}`, 60, 60_000);
      if (!limited.ok) return toolError("Too many requests. Wait a moment and try again.");
      try {
        const ctx = await companion.getCompanionContext(auth.userId);
        const text = ctx.area
          ? `Current area: ${ctx.area.nameEn} (Act ${ctx.area.act ?? "?"}, ${ctx.guideSteps.length} guide step(s), ${ctx.bonuses.length} bonus(es))${ctx.stale ? " [stale >30m]" : ""}.`
          : ctx.note ?? "No area reported by Luminarch Companion yet. Ask the user where they are and call get_catalog_area.";
        return textResult(text, ctx as unknown as Record<string, unknown>);
      } catch (error) {
        return toolError(error instanceof Error ? error.message : "Unable to load companion context.");
      }
    }
  );

  server.registerTool(
    "get_catalog_area",
    {
      title: "Get campaign area guide",
      description:
        "Use this to look up a Path of Exile 2 campaign area by id (e.g. g1_2) or name (e.g. Clearfell) and return its guide steps, permanent bonuses, and next steps from the Guia do Exilado catalog (MIT, zahduk). Do not invent quest rewards not present in the response.",
      inputSchema: {
        areaId: z
          .string()
          .min(1)
          .max(120)
          .describe("Area id (e.g. g1_2) or area name in English or Portuguese (e.g. Clearfell).")
      },
      outputSchema: {
        area: z.any(),
        guideSteps: z.array(z.any()),
        bonuses: z.array(z.any()),
        nextSteps: z.array(z.any()),
        catalogVersion: z.string(),
        attribution: z.string()
      },
      annotations: READ_ONLY,
      _meta: { securitySchemes }
    },
    async ({ areaId }, extra) => {
      const auth = requireUser(extra, appUrl);
      if ("error" in auth) return auth.error;
      const limited = await limit(`mcp:get_catalog_area:${auth.userId}`, 60, 60_000);
      if (!limited.ok) return toolError("Too many requests. Wait a moment and try again.");
      try {
        const detail = await getCatalogAreaDetail(areaId);
        if (!detail) {
          return toolError(`Area "${areaId}" was not found in the campaign catalog.`);
        }
        return textResult(
          `Area ${detail.area.nameEn} (${detail.area.id}, Act ${detail.area.act ?? "?"}): ${detail.guideSteps.length} step(s), ${detail.bonuses.length} permanent bonus(es).`,
          detail as unknown as Record<string, unknown>
        );
      } catch (error) {
        return toolError(error instanceof Error ? error.message : "Unable to load area details.");
      }
    }
  );

  server.registerTool(
    "parse_item_text",
    {
      title: "Parse PoE2 item text",
      description:
        "Use this whenever the player pastes a Path of Exile 2 item copied with Ctrl+C or Ctrl+Alt+C (in English or Portuguese). Parses rarity, base, item level, modifiers, tiers, and roll quality on the server and returns both ParsedItem and GGG item format.",
      inputSchema: {
        text: z
          .string()
          .min(1)
          .max(20_000)
          .describe("Raw item text copied from Path of Exile 2 (Ctrl+C or Ctrl+Alt+C) in EN or PT."),
        slot: z
          .enum(COMPANION_SLOTS)
          .optional()
          .describe("Optional equipment slot to assign as inventoryId (e.g. Helm, Weapon, Ring).")
      },
      outputSchema: {
        ok: z.literal(true),
        gameLang: z.enum(["en", "pt"]),
        advanced: z.boolean(),
        parsed: z.any(),
        gggItem: z.any(),
        modDetails: z.array(z.any()),
        untranslatedLines: z.array(z.string())
      },
      annotations: READ_ONLY,
      _meta: { securitySchemes }
    },
    async ({ text, slot }, extra) => {
      const auth = requireUser(extra, appUrl);
      if ("error" in auth) return auth.error;
      const limited = await limit(`mcp:parse_item_text:${auth.userId}`, 60, 60_000);
      if (!limited.ok) return toolError("Too many requests. Wait a moment and try again.");
      const result = parseCopiedItemText(text, { slot });
      if (!result.ok) {
        return toolError(result.error);
      }
      const label = [result.gggItem.name, result.gggItem.typeLine].filter(Boolean).join(" — ");
      return textResult(
        `Parsed ${result.gameLang.toUpperCase()} item (${result.advanced ? "Ctrl+Alt+C advanced" : "Ctrl+C basic"}): ${label} (${result.modDetails.length} mod(s)).`,
        result as unknown as Record<string, unknown>
      );
    }
  );

  server.registerTool(
    "list_companion_characters",
    {
      title: "List manual companion characters",
      description:
        "Use this when the player asks about their build, character, or upgrades and GGG is not connected (or to check manual/companion characters). Returns the manual characters saved in Luminarch Companion or the dashboard and which one is active. Do not pass a user id.",
      inputSchema: {},
      outputSchema: {
        characters: z.array(z.any())
      },
      annotations: READ_ONLY,
      _meta: { securitySchemes }
    },
    async (_args, extra) => {
      const auth = requireUser(extra, appUrl);
      if ("error" in auth) return auth.error;
      const limited = await limit(`mcp:list_companion_characters:${auth.userId}`, 60, 60_000);
      if (!limited.ok) return toolError("Too many requests. Wait a moment and try again.");
      try {
        const characters = await companion.listCharacters(auth.userId);
        return textResult(
          characters.length > 0
            ? `Found ${characters.length} manual/companion character(s).`
            : "No manual/companion characters saved yet. Ask the user for their build details or let them add characters in the Luminarch dashboard or Companion.",
          { characters }
        );
      } catch (error) {
        return toolError(error instanceof Error ? error.message : "Unable to load companion characters.");
      }
    }
  );

  server.registerTool(
    "get_companion_gear",
    {
      title: "Get manual companion character gear",
      description:
        "Use this after list_companion_characters to read the equipped items and modDetails for one manual/companion character in standard GGG item format. Pass characterId from list_companion_characters. Do not pass a user id.",
      inputSchema: {
        characterId: z
          .string()
          .uuid()
          .describe("UUID of the manual/companion character returned by list_companion_characters.")
      },
      outputSchema: {
        character: z.any(),
        modDetails: z.record(z.string(), z.array(z.any())),
        updatedAt: z.string()
      },
      annotations: READ_ONLY,
      _meta: { securitySchemes }
    },
    async ({ characterId }, extra) => {
      const auth = requireUser(extra, appUrl);
      if ("error" in auth) return auth.error;
      const limited = await limit(`mcp:get_companion_gear:${auth.userId}`, 60, 60_000);
      if (!limited.ok) return toolError("Too many requests. Wait a moment and try again.");
      try {
        const gearPayload = await companion.getCharacterGear(auth.userId, characterId);
        if (!gearPayload) {
          return toolError(`Manual/companion character "${characterId}" was not found.`);
        }
        return textResult(
          `Loaded manual gear for ${gearPayload.character.name} (${gearPayload.character.equipment.length} equipped slot(s)).`,
          gearPayload as unknown as Record<string, unknown>
        );
      } catch (error) {
        return toolError(error instanceof Error ? error.message : "Unable to load companion gear.");
      }
    }
  );

  server.registerTool(
    "get_league_economy",
    {
      title: "Get PoE2 league economy rates (poe.ninja)",
      description:
        "Use this when the player asks about Path of Exile 2 currency ratios (Divine/Exalted/Chaos), essence/omen/fragment prices, or when estimating upgrade budgets in the current league.",
      inputSchema: {
        league: z.string().trim().max(80).optional().describe("PoE2 league name. Omit to use the active league."),
        type: z
          .enum(NINJA_ECONOMY_TYPES)
          .optional()
          .describe("Economy category on poe.ninja (defaults to Currency).")
      },
      outputSchema: {
        league: z.string(),
        type: z.string(),
        primary: z.string(),
        exaltedPerDivine: z.number().nullable(),
        lines: z.array(z.any()),
        fetchedAt: z.string()
      },
      annotations: READ_ONLY,
      _meta: { securitySchemes }
    },
    async ({ league, type }, extra) => {
      const auth = requireUser(extra, appUrl);
      if ("error" in auth) return auth.error;
      const limited = await limit(`mcp:get_league_economy:${auth.userId}`, 30, 60_000);
      if (!limited.ok) return toolError("Too many requests. Wait a moment and try again.");
      try {
        const snapshot = await getLeagueEconomy(league, type ?? "Currency");
        const top = snapshot.lines.slice(0, 25);
        return textResult(
          `Loaded ${snapshot.league} (${snapshot.type}) economy from poe.ninja. 1 Divine ≈ ${snapshot.exaltedPerDivine ?? "?"} Exalted.`,
          { ...snapshot, lines: top } as unknown as Record<string, unknown>
        );
      } catch (error) {
        return toolError(error instanceof Error ? error.message : "Unable to fetch PoE2 league economy.");
      }
    }
  );

  server.registerTool(
    "price_check_item",
    {
      title: "Price check a Path of Exile 2 item",
      description:
        "Use this when the player asks how much a Path of Exile 2 item is worth or pastes Ctrl+Alt+C item text for pricing. Queries poe.ninja and the official PoE2 trade site, returning median/min prices and a direct trade search link.",
      inputSchema: {
        rawText: z
          .string()
          .min(1)
          .max(20_000)
          .optional()
          .describe("Optional raw Ctrl+C / Ctrl+Alt+C item text to parse automatically."),
        name: z.string().trim().max(120).optional().describe("Unique or item name if not passing rawText."),
        baseType: z.string().trim().max(120).optional().describe("Item base type (e.g. Heavy Belt, Dualstring Bow)."),
        rarity: z.string().trim().max(40).optional().describe("Item rarity (Unique, Rare, Magic, Normal, Currency)."),
        itemLevel: z.number().int().min(1).max(100).optional(),
        corrupted: z.boolean().optional(),
        league: z.string().trim().max(80).optional()
      },
      outputSchema: {
        league: z.string(),
        queryLabel: z.string(),
        totalListings: z.number(),
        tradeUrl: z.string().nullable(),
        medianPrice: z.any().nullable(),
        minPrice: z.any().nullable(),
        listings: z.array(z.any()),
        ninjaMatch: z.any().nullable(),
        exaltedPerDivine: z.number().nullable(),
        note: z.string().optional()
      },
      annotations: READ_ONLY,
      _meta: { securitySchemes }
    },
    async (args, extra) => {
      const auth = requireUser(extra, appUrl);
      if ("error" in auth) return auth.error;
      const limited = await limit(`mcp:price_check_item:${auth.userId}`, 15, 60_000);
      if (!limited.ok) return toolError("Too many price-check requests. Wait a moment and try again.");
      try {
        let name = args.name;
        let baseType = args.baseType;
        let rarity = args.rarity;
        let itemLevel = args.itemLevel;
        let corrupted = args.corrupted;

        if (args.rawText) {
          const parsed = parseCopiedItemText(args.rawText);
          if (!parsed.ok) return toolError(parsed.error);
          const rawParsed = parsed.parsed as Record<string, unknown>;
          name = name ?? (parsed.gggItem.name || undefined);
          baseType = baseType ?? (parsed.gggItem.baseType || parsed.gggItem.typeLine || undefined);
          rarity = rarity ?? (typeof rawParsed.rarity === "string" ? rawParsed.rarity : undefined);
          itemLevel =
            itemLevel ??
            (typeof rawParsed.itemLevel === "number" ? rawParsed.itemLevel : undefined);
          corrupted = corrupted ?? parsed.gggItem.corrupted;
        }

        const result = await priceCheckPoe2Item({
          league: args.league,
          name,
          baseType,
          rarity,
          itemLevel,
          corrupted
        });

        const priceText = result.medianPrice
          ? `median ~${result.medianPrice.amount} ${result.medianPrice.currency}`
          : "no listings found";

        return textResult(
          `Price check for ${result.queryLabel} (${result.league}): ${priceText} (${result.totalListings} total listing(s)).`,
          result as unknown as Record<string, unknown>
        );
      } catch (error) {
        return toolError(error instanceof Error ? error.message : "Unable to run price check.");
      }
    }
  );

  server.registerTool(
    "build_poe2_regex",
    {
      title: "Build a Path of Exile 2 vendor/stash/waystone search regex",
      description:
        "Use this when the player asks for a PoE2 vendor, stash, or waystone search string (regex) tailored to their build, or wants one of the built-in presets. Returns a ready-to-paste string within the 250-char PoE2 limit.",
      inputSchema: {
        presetId: z
          .string()
          .trim()
          .max(60)
          .optional()
          .describe(`Optional preset id: ${POE2_REGEX_PRESETS.map((p) => p.id).join(", ")}.`),
        include: z
          .array(z.string().trim().min(1).max(80))
          .max(12)
          .optional()
          .describe("Terms or regex snippets to match (OR by default, or AND if matchAllIncludes=true)."),
        exclude: z
          .array(z.string().trim().min(1).max(80))
          .max(12)
          .optional()
          .describe("Terms or regex snippets to exclude with ! (e.g. rippy waystone mods)."),
        matchAllIncludes: z.boolean().optional().describe("If true, each include term is required (AND)."),
        lang: z.enum(["en", "pt"]).optional().describe("Game client language (en or pt).")
      },
      outputSchema: {
        regex: z.string(),
        length: z.number(),
        withinLimit: z.boolean(),
        limit: z.number(),
        presetUsed: z.string().nullable(),
        availablePresets: z.array(z.any())
      },
      annotations: READ_ONLY,
      _meta: { securitySchemes }
    },
    async (args, extra) => {
      const auth = requireUser(extra, appUrl);
      if ("error" in auth) return auth.error;
      const built = buildPoe2Regex(args);
      return textResult(
        built.regex
          ? `PoE2 regex (${built.length}/${built.limit} chars): ${built.regex}`
          : "No regex terms provided; returning available presets.",
        {
          ...built,
          availablePresets: POE2_REGEX_PRESETS.map((p) => ({
            id: p.id,
            category: p.category,
            namePt: p.namePt,
            nameEn: p.nameEn
          }))
        } as unknown as Record<string, unknown>
      );
    }
  );

  server.registerTool(
    "check_waystone_mods",
    {
      title: "Check Path of Exile 2 Waystone modifiers for danger",
      description:
        "Use this when the player pastes a PoE2 Waystone (Ctrl+Alt+C) to check for dangerous/rippy modifiers (minus max res, elemental penetration, less recovery, crit, curses) and positive farming modifiers.",
      inputSchema: {
        rawText: z.string().min(1).max(20_000).describe("Raw Waystone text copied from Path of Exile 2.")
      },
      outputSchema: {
        isWaystone: z.boolean(),
        tier: z.number().nullable(),
        riskLevel: z.enum(["safe", "caution", "danger"]),
        dangerMods: z.array(z.any()),
        cautionMods: z.array(z.any()),
        goodMods: z.array(z.any()),
        summaryPt: z.string()
      },
      annotations: READ_ONLY,
      _meta: { securitySchemes }
    },
    async ({ rawText }, extra) => {
      const auth = requireUser(extra, appUrl);
      if ("error" in auth) return auth.error;
      const result = checkWaystoneText(rawText);
      return textResult(result.summaryPt, result as unknown as Record<string, unknown>);
    }
  );

  server.registerTool(
    "parse_poe2_build_file",
    {
      title: "Parse a Path of Exile 2 .build file",
      description:
        "Use this when the player pastes or shares the contents of a PoE2 .build file (JSON, text, or base64-encoded build). Extracts class, ascendancy, skills, and target gear slots so you can compare against their equipped Paperdoll gear.",
      inputSchema: {
        content: z.string().min(1).max(200_000).describe("Raw contents of the .build file."),
        name: z.string().trim().max(120).optional().describe("Optional fallback build name.")
      },
      outputSchema: {
        name: z.string(),
        className: z.string().nullable(),
        ascendancy: z.string().nullable(),
        level: z.number().nullable(),
        mainSkill: z.string().nullable(),
        skills: z.array(z.string()),
        targetSlots: z.record(z.string(), z.any()),
        notes: z.array(z.string()),
        sourceFormat: z.string()
      },
      annotations: READ_ONLY,
      _meta: { securitySchemes }
    },
    async ({ content, name }, extra) => {
      const auth = requireUser(extra, appUrl);
      if ("error" in auth) return auth.error;
      const parsed = parseDotBuildContent(content, name);
      const slotCount = Object.keys(parsed.targetSlots).length;
      return textResult(
        `Parsed .build "${parsed.name}" (${parsed.className ?? "unknown class"}, ${slotCount} target gear slot(s)).`,
        parsed as unknown as Record<string, unknown>
      );
    }
  );

  server.registerTool(
    "get_craft_mod_pool",
    {
      title: "Get PoE2 craft modifier pool and tiers by item category and iLvl",
      description:
        "Use this when planning a Path of Exile 2 craft (Craft of Exile style) to inspect available prefixes, suffixes, weights, and tier breakpoints for a given item category and item level.",
      inputSchema: {
        category: z.enum(["weapon", "armour", "jewellery", "boots"]),
        itemLevel: z.number().int().min(1).max(100).default(82)
      },
      outputSchema: {
        category: z.string(),
        itemLevel: z.number(),
        mods: z.array(z.any())
      },
      annotations: READ_ONLY,
      _meta: { securitySchemes }
    },
    async ({ category, itemLevel }, extra) => {
      const auth = requireUser(extra, appUrl);
      if ("error" in auth) return auth.error;
      const mods = getModPoolForCategory(category, itemLevel);
      return textResult(
        `Loaded ${mods.length} craftable mod group(s) for ${category} at iLvl ${itemLevel}.`,
        { category, itemLevel, mods } as unknown as Record<string, unknown>
      );
    }
  );

  server.registerTool(
    "simulate_craft_odds",
    {
      title: "Calculate PoE2 crafting probability and expected Exalted cost",
      description:
        "Use this when advising whether to craft or buy an item in Path of Exile 2. Computes probability per try, average attempts, and expected Exalted Orb cost for hitting a target modifier and minimum tier.",
      inputSchema: {
        category: z.enum(["weapon", "armour", "jewellery", "boots"]),
        itemLevel: z.number().int().min(1).max(100).default(82),
        targetModId: z.string().trim().min(1).max(60).describe("Mod id from get_craft_mod_pool (e.g. max_life, move_speed, inc_phys, fire_res, plus_skills)."),
        minTier: z.number().int().min(1).max(5).optional().describe("Minimum desired tier (1 = best)."),
        currency: z.enum(["exalted", "chaos"]).optional().describe("Currency used per roll (default exalted).")
      },
      outputSchema: {
        found: z.boolean(),
        modLabel: z.string().optional(),
        affix: z.string().optional(),
        probabilityPerTry: z.number(),
        avgAttempts: z.number().nullable(),
        estimatedCostExalted: z.number().nullable(),
        note: z.string()
      },
      annotations: READ_ONLY,
      _meta: { securitySchemes }
    },
    async (args, extra) => {
      const auth = requireUser(extra, appUrl);
      if ("error" in auth) return auth.error;
      const result = calculateCraftOdds(args);
      return textResult(
        result.found
          ? `${result.modLabel}: ${result.probabilityPerTry}% per try (~${result.avgAttempts} tries, ~${result.estimatedCostExalted} Ex).`
          : result.note,
        result as unknown as Record<string, unknown>
      );
    }
  );

  return server;
}
