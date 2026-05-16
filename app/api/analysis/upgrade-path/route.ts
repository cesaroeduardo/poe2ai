import { NextRequest, NextResponse } from "next/server";
import { requireActionApiKey } from "@/lib/auth";
import { getCharacterEquipment } from "@/lib/ggg/client";
import { getActiveConnection, getValidAccessToken } from "@/lib/ggg/tokens";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { upgradePathSchema } from "@/lib/schemas";

export async function POST(request: NextRequest) {
  const auth = await requireActionApiKey(request);
  if ("response" in auth) return auth.response;

  const limiterKey = auth.userId ? `analysis:${auth.userId}` : `analysis:manual:${getClientIp(request)}`;
  const limited = await rateLimit(limiterKey, 30, 60_000);
  if (!limited.ok) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  const parsed = upgradePathSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request body.", issues: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const requestedLeague = parsed.data.league ?? parsed.data.manualContext?.league;

    if (!auth.userId || !parsed.data.characterId) {
      return NextResponse.json({
        mode: "manual",
        character: parsed.data.manualContext ?? null,
        detectedProblems: [],
        upgradePriorities: [],
        marketQueriesSuggested: [],
        poeNinjaComparisonsSuggested: [],
        confidence: "low",
        notes: [
          "Manual mode: no connected GGG account data was fetched.",
          "The GPT should ask targeted follow-up questions for missing character, gear, defense, damage, content and budget details before making confident recommendations.",
          `Goal: ${parsed.data.goal}`,
          parsed.data.budget ? `Budget: ${parsed.data.budget}` : "Budget not provided.",
          requestedLeague ? `League: ${requestedLeague}` : "League not provided."
        ]
      });
    }

    const connection = await getActiveConnection(auth.userId);
    if (!connection) {
      return NextResponse.json({
        mode: "manual",
        character: parsed.data.manualContext ?? null,
        detectedProblems: [],
        upgradePriorities: [],
        marketQueriesSuggested: [],
        poeNinjaComparisonsSuggested: [],
        confidence: "low",
        notes: [
          "Manual mode: the provided userId does not have an active GGG connection.",
          "The GPT should continue by asking the user for their current character scenario.",
          `Goal: ${parsed.data.goal}`,
          parsed.data.budget ? `Budget: ${parsed.data.budget}` : "Budget not provided."
        ]
      });
    }

    const accessToken = await getValidAccessToken(connection);
    const character = await getCharacterEquipment(accessToken, parsed.data.characterId);

    return NextResponse.json({
      mode: "connected",
      character,
      detectedProblems: [],
      upgradePriorities: [],
      marketQueriesSuggested: [],
      poeNinjaComparisonsSuggested: [],
      confidence: "low",
      notes: [
        "MVP response: raw character data is prepared for GPT-side analysis.",
        `Goal: ${parsed.data.goal}`,
        parsed.data.budget ? `Budget: ${parsed.data.budget}` : "Budget not provided.",
        parsed.data.league ? `League: ${parsed.data.league}` : "League not provided."
      ]
    });
  } catch {
    return NextResponse.json({ error: "Unable to prepare upgrade-path analysis payload." }, { status: 502 });
  }
}
