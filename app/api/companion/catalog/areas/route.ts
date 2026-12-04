import { NextRequest, NextResponse } from "next/server";
import { getCatalog } from "@/lib/catalog/store";
import { requireCompanionDevice } from "@/lib/companion/auth";
import { getCompanionStore } from "@/lib/companion/store";

export async function GET(request: NextRequest) {
  const auth = await requireCompanionDevice(request, getCompanionStore());
  if ("response" in auth) return auth.response;

  const catalog = await getCatalog();
  return NextResponse.json({
    catalogVersion: catalog.sourceCommit,
    areas: catalog.areas
  });
}
