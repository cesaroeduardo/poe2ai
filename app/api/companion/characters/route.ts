import { NextRequest, NextResponse } from "next/server";
import { requireActionAuth, requireUserJson } from "@/lib/auth";
import { manualCharacterSchema } from "@/lib/companion/schemas";
import { getCompanionStore } from "@/lib/companion/store";
import { env } from "@/lib/env";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const auth = await requireActionAuth(request);
  if ("response" in auth) return auth.response;

  const limited = await rateLimit(`companion-chars:${auth.context.userId}`, 60, 60_000);
  if (!limited.ok) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  try {
    const characters = await getCompanionStore().listCharacters(auth.context.userId);
    return NextResponse.json(
      { manualModeEnabled: env.manualModeEnabled(), characters },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ error: "Unable to load companion characters." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!env.manualModeEnabled()) {
    return NextResponse.json(
      { error: "Manual character management is disabled while GGG API mode is active." },
      { status: 403 }
    );
  }

  const auth = await requireUserJson();
  if ("response" in auth) return auth.response;

  const parsed = manualCharacterSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid character payload.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const character = await getCompanionStore().upsertManualCharacter(auth.user.id, parsed.data);
    return NextResponse.json({ character }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Unable to save manual character." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!env.manualModeEnabled()) {
    return NextResponse.json(
      { error: "Manual character management is disabled while GGG API mode is active." },
      { status: 403 }
    );
  }

  const auth = await requireUserJson();
  if ("response" in auth) return auth.response;

  const characterId = request.nextUrl.searchParams.get("id")?.trim();
  if (!characterId || !/^[0-9a-f-]{36}$/i.test(characterId)) {
    return NextResponse.json({ error: "Valid character id is required." }, { status: 400 });
  }

  try {
    const deleted = await getCompanionStore().deleteManualCharacter(auth.user.id, characterId);
    if (!deleted) return NextResponse.json({ error: "Character not found." }, { status: 404 });
    return NextResponse.json({ deleted: true, id: characterId });
  } catch {
    return NextResponse.json({ error: "Unable to delete manual character." }, { status: 500 });
  }
}
