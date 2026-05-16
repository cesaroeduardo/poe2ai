import { NextRequest, NextResponse } from "next/server";
import { requireActionAuth } from "@/lib/auth";
import { getCharacterEquipment } from "@/lib/ggg/client";
import { getActiveConnection, getValidAccessToken } from "@/lib/ggg/tokens";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { upgradePathSchema } from "@/lib/schemas";

export async function POST(request: NextRequest) {
  const auth = await requireActionAuth(request);
  if ("response" in auth) return auth.response;

  const limited = await rateLimit(`analysis:${auth.context.userId}:${getClientIp(request)}`, 30, 60_000);
  if (!limited.ok) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  const parsed = upgradePathSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request body.", issues: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const connection = await getActiveConnection(auth.context.userId);
    if (!connection) return NextResponse.json({ error: "GGG account is not connected." }, { status: 409 });

    const accessToken = await getValidAccessToken(connection);
    const character = await getCharacterEquipment(accessToken, parsed.data.characterId);

    return NextResponse.json({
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
