import {
  GggApiError,
  getAccountProfile,
  getCharacterEquipment,
  getCharacters,
  gggAccessCooldownKey,
  type GggCallOptions,
  type GggProfile,
  type StoredGggConnection
} from "@/lib/ggg/client";
import { clearGggCooldown, getGggCooldown } from "@/lib/ggg/policy";
import { getActiveConnection, getValidAccessToken } from "@/lib/ggg/tokens";
import { redactSecrets } from "@/lib/poe/redact";
import { upgradePathSchema, type UpgradePathInput } from "@/lib/schemas";

export class PoeServiceError extends Error {
  constructor(
    message: string,
    public status: number,
    public retryAfterSeconds?: number
  ) {
    super(message);
  }
}

export type AccountSummary = {
  connected: boolean;
  account?: {
    name: string | null;
    id: string | null;
    locale: string | null;
    scopes: string[] | null;
  };
};

export type UpgradePathResult = {
  mode: "connected" | "manual";
  character: unknown;
  detectedProblems: unknown[];
  upgradePriorities: unknown[];
  marketQueriesSuggested: unknown[];
  poeNinjaComparisonsSuggested: unknown[];
  confidence: "low" | "medium" | "high";
  notes: string[];
};

export type PoeDependencies = {
  getActiveConnection: typeof getActiveConnection;
  getValidAccessToken: typeof getValidAccessToken;
  getAccountProfile: typeof getAccountProfile;
  getCharacters: typeof getCharacters;
  getCharacterEquipment: typeof getCharacterEquipment;
};

const defaultDependencies: PoeDependencies = {
  getActiveConnection,
  getValidAccessToken,
  getAccountProfile,
  getCharacters,
  getCharacterEquipment
};

function mapGgg(error: unknown): PoeServiceError {
  if (error instanceof PoeServiceError) return error;
  if (error instanceof GggApiError) {
    if (error.status === 401) return new PoeServiceError("GGG access token expired or revoked.", 401);
    if (error.status === 403) return new PoeServiceError("GGG token does not include the required scope.", 403);
    if (error.status === 404) return new PoeServiceError("Character was not found.", 404);
    if (error.status === 429) {
      return new PoeServiceError(error.message, 429, error.retryAfterSeconds ?? 60);
    }
    if (error.status >= 400 && error.status < 500) {
      return new PoeServiceError("GGG API request failed.", error.status);
    }
  }
  return new PoeServiceError("GGG API request failed.", 502);
}

export function httpErrorFromPoe(error: unknown, fallback: string) {
  if (error instanceof PoeServiceError && (error.status === 400 || error.status === 409 || error.status === 429)) {
    return { status: error.status, message: error.message, retryAfterSeconds: error.retryAfterSeconds };
  }
  return { status: 502, message: fallback, retryAfterSeconds: undefined };
}

function assertCharacterName(characterName: string) {
  if (!/^[^/\\?#\u0000-\u001f]{1,200}$/.test(characterName)) {
    throw new PoeServiceError("Invalid character name.", 400);
  }
}

function manualResult(input: UpgradePathInput, notes: string[]): UpgradePathResult {
  const requestedLeague = input.league ?? input.manualContext?.league;
  return {
    mode: "manual",
    character: input.manualContext ?? null,
    detectedProblems: [],
    upgradePriorities: [],
    marketQueriesSuggested: [],
    poeNinjaComparisonsSuggested: [],
    confidence: "low",
    notes: [
      ...notes,
      `Goal: ${input.goal}`,
      input.budget ? `Budget: ${input.budget}` : "Budget not provided.",
      requestedLeague ? `League: ${requestedLeague}` : "League not provided."
    ]
  };
}

export function createPoeService(deps: PoeDependencies = defaultDependencies) {
  async function callWithConnection<T>(
    connection: StoredGggConnection,
    userId: string,
    path: string,
    run: (accessToken: string, options: GggCallOptions) => Promise<T>
  ) {
    const key = gggAccessCooldownKey(userId, path);
    const blocked = getGggCooldown(key);
    if (blocked) {
      throw new PoeServiceError(
        "GGG API rate limit reached. Try again later.",
        429,
        Math.max(1, Math.ceil((blocked.until - Date.now()) / 1000))
      );
    }

    try {
      const accessToken = await deps.getValidAccessToken(connection);
      return await run(accessToken, { cooldownKey: key, recordUnauthorized: false });
    } catch (error) {
      if (error instanceof GggApiError && error.status === 401) {
        clearGggCooldown(key);
        try {
          const accessToken = await deps.getValidAccessToken(connection, { force: true });
          return await run(accessToken, { cooldownKey: key, recordUnauthorized: true });
        } catch (retryError) {
          throw mapGgg(retryError);
        }
      }
      throw mapGgg(error);
    }
  }

  return {
    async getAccountSummary(userId: string): Promise<AccountSummary> {
      const connection = await deps.getActiveConnection(userId);
      if (!connection) return { connected: false };
      const profilePayload = await callWithConnection(connection, userId, "/profile", (accessToken, options) =>
        deps.getAccountProfile(accessToken, options)
      );
      const profile: GggProfile | undefined =
        profilePayload && typeof profilePayload === "object" && "profile" in profilePayload
          ? profilePayload.profile
          : profilePayload;
      return {
        connected: true,
        account: {
          name: profile?.name ?? connection.ggg_account_name,
          id: profile?.uuid ?? connection.ggg_account_id,
          locale: profile?.locale ?? null,
          scopes: connection.scopes
        }
      };
    },

    async listCharacters(userId: string) {
      const connection = await deps.getActiveConnection(userId);
      if (!connection) throw new PoeServiceError("GGG account is not connected.", 409);
      const payload = await callWithConnection(connection, userId, "/character/poe2", (accessToken, options) =>
        deps.getCharacters(accessToken, options)
      );
      return redactSecrets(payload);
    },

    async getCharacterEquipment(userId: string, characterName: string) {
      assertCharacterName(characterName);
      const connection = await deps.getActiveConnection(userId);
      if (!connection) throw new PoeServiceError("GGG account is not connected.", 409);
      const path = `/character/poe2/${encodeURIComponent(characterName)}`;
      const payload = await callWithConnection(connection, userId, path, (accessToken, options) =>
        deps.getCharacterEquipment(accessToken, characterName, options)
      );
      return redactSecrets(payload);
    },

    async prepareUpgradePath(userId: string | null, input: UpgradePathInput): Promise<UpgradePathResult> {
      const parsed = upgradePathSchema.safeParse(input);
      if (!parsed.success) {
        throw new PoeServiceError("Invalid request body.", 400);
      }
      const data = parsed.data;

      if (!userId || !data.characterId) {
        return manualResult(data, [
          "Manual mode: no connected GGG account data was fetched.",
          "The GPT should ask targeted follow-up questions for missing character, gear, defense, damage, content and budget details before making confident recommendations."
        ]);
      }

      const connection = await deps.getActiveConnection(userId);
      if (!connection) {
        return {
          mode: "manual",
          character: data.manualContext ?? null,
          detectedProblems: [],
          upgradePriorities: [],
          marketQueriesSuggested: [],
          poeNinjaComparisonsSuggested: [],
          confidence: "low",
          notes: [
            "Manual mode: the provided userId does not have an active GGG connection.",
            "The GPT should continue by asking the user for their current character scenario.",
            `Goal: ${data.goal}`,
            data.budget ? `Budget: ${data.budget}` : "Budget not provided."
          ]
        };
      }

      const path = `/character/poe2/${encodeURIComponent(data.characterId)}`;
      const character = await callWithConnection(connection, userId, path, (accessToken, options) =>
        deps.getCharacterEquipment(accessToken, data.characterId as string, options)
      );

      return {
        mode: "connected",
        character: redactSecrets(character),
        detectedProblems: [],
        upgradePriorities: [],
        marketQueriesSuggested: [],
        poeNinjaComparisonsSuggested: [],
        confidence: "low",
        notes: [
          "MVP response: raw character data is prepared for GPT-side analysis.",
          `Goal: ${data.goal}`,
          data.budget ? `Budget: ${data.budget}` : "Budget not provided.",
          data.league ? `League: ${data.league}` : "League not provided."
        ]
      };
    }
  };
}

export type PoeService = ReturnType<typeof createPoeService>;

export const poeService = createPoeService();
