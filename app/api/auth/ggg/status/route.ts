import { NextResponse } from "next/server";
import { requireUserJson } from "@/lib/auth";
import { getActiveConnection } from "@/lib/ggg/tokens";

export async function GET() {
  const auth = await requireUserJson();
  if ("response" in auth) return auth.response;

  try {
    const connection = await getActiveConnection(auth.user.id);
    return NextResponse.json({
      connected: Boolean(connection),
      account: connection
        ? {
            name: connection.ggg_account_name,
            id: connection.ggg_account_id,
            scopes: connection.scopes,
            connectedAt: connection.connected_at
          }
        : null
    });
  } catch {
    return NextResponse.json({ error: "Unable to load GGG status." }, { status: 500 });
  }
}
