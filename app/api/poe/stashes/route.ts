import { NextResponse } from "next/server";
import { getStashes } from "@/lib/ggg/client";

export async function GET() {
  try {
    const payload = await getStashes();
    return NextResponse.json(payload);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "GGG endpoint not configured. Confirm official endpoint before enabling."
      },
      { status: 501 }
    );
  }
}
