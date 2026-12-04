import { NextRequest, NextResponse } from "next/server";
import { requireActionAuth, requireUserJson } from "@/lib/auth";
import { COMPANION_SLOTS, type CompanionSlot } from "@/lib/catalog/types";
import { manualGearSlotSchema } from "@/lib/companion/schemas";
import { getCompanionStore } from "@/lib/companion/store";
import { env } from "@/lib/env";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ characterId: string }> }
) {
  const auth = await requireActionAuth(request);
  if ("response" in auth) return auth.response;

  const limited = await rateLimit(`companion-gear:${auth.context.userId}`, 60, 60_000);
  if (!limited.ok) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  const { characterId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(characterId)) {
    return NextResponse.json({ error: "Invalid character id." }, { status: 400 });
  }

  try {
    const payload = await getCompanionStore().getCharacterGear(auth.context.userId, characterId);
    if (!payload) return NextResponse.json({ error: "Character not found." }, { status: 404 });
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Unable to load character gear." }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ characterId: string }> }
) {
  if (!env.manualModeEnabled()) {
    return NextResponse.json(
      { error: "Manual gear entry is disabled while GGG API mode is active." },
      { status: 403 }
    );
  }

  const auth = await requireUserJson();
  if ("response" in auth) return auth.response;

  const { characterId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(characterId)) {
    return NextResponse.json({ error: "Invalid character id." }, { status: 400 });
  }

  const parsed = manualGearSlotSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid gear payload.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await getCompanionStore().upsertManualGearSlot(
      auth.user.id,
      characterId,
      parsed.data.slot,
      parsed.data.rawText
    );
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Unable to save gear slot." }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ characterId: string }> }
) {
  if (!env.manualModeEnabled()) {
    return NextResponse.json(
      { error: "Manual gear entry is disabled while GGG API mode is active." },
      { status: 403 }
    );
  }

  const auth = await requireUserJson();
  if ("response" in auth) return auth.response;

  const { characterId } = await context.params;
  const slot = request.nextUrl.searchParams.get("slot")?.trim() as CompanionSlot | undefined;
  if (!/^[0-9a-f-]{36}$/i.test(characterId) || !slot || !COMPANION_SLOTS.includes(slot)) {
    return NextResponse.json({ error: "Valid characterId and slot are required." }, { status: 400 });
  }

  try {
    const deleted = await getCompanionStore().deleteManualGearSlot(auth.user.id, characterId, slot);
    if (!deleted) return NextResponse.json({ error: "Gear slot not found." }, { status: 404 });
    return NextResponse.json({ deleted: true, slot });
  } catch {
    return NextResponse.json({ error: "Unable to delete gear slot." }, { status: 500 });
  }
}
