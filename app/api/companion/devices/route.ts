import { NextResponse } from "next/server";
import { requireUserJson } from "@/lib/auth";
import { getCompanionStore } from "@/lib/companion/store";

export async function GET() {
  const auth = await requireUserJson();
  if ("response" in auth) return auth.response;

  try {
    const devices = await getCompanionStore().listDevices(auth.user.id);
    return NextResponse.json({ devices }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Unable to load companion devices." }, { status: 500 });
  }
}
