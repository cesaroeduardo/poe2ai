import { NextRequest, NextResponse } from "next/server";
import { bearerToken } from "@/lib/auth";
import { getCompanionStore, type AuthenticatedDevice, type CompanionStore } from "@/lib/companion/store";

export async function requireCompanionDevice(
  request: NextRequest,
  store: CompanionStore = getCompanionStore()
): Promise<{ device: AuthenticatedDevice } | { response: NextResponse }> {
  const token = bearerToken(request.headers.get("authorization"));
  if (!token) {
    return {
      response: NextResponse.json(
        { error: "Companion device bearer token required." },
        { status: 401 }
      )
    };
  }

  const device = await store.authenticateDevice(token);
  if (!device) {
    return {
      response: NextResponse.json(
        { error: "Companion device token is invalid or has been revoked." },
        { status: 401 }
      )
    };
  }

  return { device };
}
