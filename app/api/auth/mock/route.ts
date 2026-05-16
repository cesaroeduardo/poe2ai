import { NextResponse } from "next/server";
import { isMockMode, MOCK_SESSION_COOKIE } from "@/lib/ggg/mock";

export async function POST(request: Request) {
  if (!isMockMode()) {
    return NextResponse.json({ error: "Mock mode not enabled" }, { status: 403 });
  }
  const redirect = NextResponse.redirect(new URL("/dashboard", request.url));
  redirect.cookies.set(MOCK_SESSION_COOKIE, "1", {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24
  });
  return redirect;
}

export async function DELETE(request: Request) {
  if (!isMockMode()) {
    return NextResponse.json({ error: "Mock mode not enabled" }, { status: 403 });
  }
  const redirect = NextResponse.redirect(new URL("/login", request.url));
  redirect.cookies.delete(MOCK_SESSION_COOKIE);
  return redirect;
}
