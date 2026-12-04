import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { isMockMode, MOCK_USER, MOCK_SESSION_COOKIE } from "@/lib/ggg/mock";

export type AuthContext = {
  userId: string;
  source: "supabase" | "gpt-action";
};

export function bearerToken(authorizationHeader: string | null) {
  return authorizationHeader?.startsWith("Bearer ") ? authorizationHeader.slice("Bearer ".length) : null;
}

export function gptActionKeyMatches(authorizationHeader: string | null, expectedApiKey: string | undefined) {
  const bearer = bearerToken(authorizationHeader);
  return Boolean(expectedApiKey && bearer === expectedApiKey);
}

export function resolveGptActionUserId(input: {
  authorizationHeader: string | null;
  expectedApiKey: string | undefined;
  userId: string | null;
}) {
  if (gptActionKeyMatches(input.authorizationHeader, input.expectedApiKey) && input.userId) {
    return input.userId;
  }
  return null;
}

export async function getCurrentUser() {
  if (isMockMode()) {
    const cookieStore = await cookies();
    if (cookieStore.get(MOCK_SESSION_COOKIE)?.value === "1") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return MOCK_USER as any;
    }
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return user;
}

export async function requireUserJson() {
  const user = await getCurrentUser();
  if (!user) {
    return {
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 })
    };
  }
  return { user };
}

export async function getActionAuthContext(request: NextRequest): Promise<AuthContext | null> {
  const user = await getCurrentUser();
  if (user) {
    return { userId: user.id, source: "supabase" };
  }

  const actionUserId = resolveGptActionUserId({
    authorizationHeader: request.headers.get("authorization"),
    expectedApiKey: env.gptActionApiKey(),
    userId: request.nextUrl.searchParams.get("userId") ?? request.headers.get("x-user-id")
  });

  if (actionUserId) {
    return { userId: actionUserId, source: "gpt-action" };
  }

  return null;
}

export async function requireActionAuth(request: NextRequest) {
  const context = await getActionAuthContext(request);
  if (!context) {
    return {
      response: NextResponse.json(
        { error: "Authentication required. Use Supabase session or GPT Action bearer token with x-user-id." },
        { status: 401 }
      )
    };
  }
  return { context };
}

export async function requireActionApiKey(request: NextRequest) {
  const user = await getCurrentUser();
  if (user) {
    return { source: "supabase" as const, userId: user.id };
  }

  if (gptActionKeyMatches(request.headers.get("authorization"), env.gptActionApiKey())) {
    return {
      source: "gpt-action" as const,
      userId: request.nextUrl.searchParams.get("userId") ?? request.headers.get("x-user-id")
    };
  }

  return {
    response: NextResponse.json({ error: "Authentication required. Use the configured GPT Action bearer token." }, { status: 401 })
  };
}
