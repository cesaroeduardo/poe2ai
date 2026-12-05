import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SiteLogo } from "@/components/site-logo";
import { getCurrentUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { GGG_THIRD_PARTY_NOTICE, mcpResourceUrl } from "@/lib/mcp/constants";
import { OauthError } from "@/lib/mcp/oauth/clients";
import { createConsentToken, parseAuthorizeParams, validateAuthorizeClient } from "@/lib/mcp/oauth/flow";
import { issuerFromAppUrl } from "@/lib/mcp/oauth/metadata";
import { getOauthStore } from "@/lib/mcp/oauth/supabase-store";

export const dynamic = "force-dynamic";

const SCOPE_LABELS: Record<string, string> = {
  "luminarch:read": "Read your Luminarch account and the Path of Exile 2 data connected to it.",
  openid: "Identify this Luminarch account.",
  email: "Read the email address on this Luminarch account.",
  profile: "Read the profile name on this Luminarch account."
};

export default async function OauthAuthorizePage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") params.set(key, value);
  }

  const next = `/oauth/authorize?${params.toString()}`;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);

  let consent = "";
  let clientName = "ChatGPT";
  let scopes: string[] = [];

  try {
    const request = parseAuthorizeParams(params);
    const validated = await validateAuthorizeClient({
      request,
      configuredResource: mcpResourceUrl(env.appUrl()),
      store: getOauthStore()
    });
    clientName = validated.client.clientName || clientName;
    scopes = request.scope.split(/\s+/);
    consent = createConsentToken({
      ...request,
      resource: validated.resource,
      userId: user.id,
      exp: Date.now() + 10 * 60 * 1000
    });
  } catch (error) {
    if (!(error instanceof OauthError)) {
      console.error("mcp oauth authorize unexpected error", error);
    }
    const description = error instanceof OauthError ? error.message : "Authorization request is invalid.";
    const code = error instanceof OauthError ? error.oauthError : "invalid_request";
    redirect(`/oauth/error?error=${encodeURIComponent(code)}&error_description=${encodeURIComponent(description)}`);
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8 sm:px-6 sm:py-10">
      <div className="w-full max-w-lg">
        <SiteLogo className="mb-6" />
        <Card>
          <h1 className="text-xl font-bold text-poe-text sm:text-2xl">Connect Luminarch</h1>
          <p className="mt-3 break-words text-sm leading-6 text-poe-muted">
            {clientName} is asking to use Luminarch for the account {user.email ?? user.id}. This grants access only to
            that signed-in account.
          </p>
          <ul className="mt-4 space-y-2 text-sm text-poe-text">
            {scopes.map((scope) => (
              <li key={scope}>{SCOPE_LABELS[scope] ?? scope}</li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-5 text-poe-muted">{GGG_THIRD_PARTY_NOTICE}</p>
          <p className="mt-2 text-xs leading-5 text-poe-muted">
            Luminarch never asks for your Grinding Gear Games password, POESESSID, or cookies. Read the{" "}
            <a className="text-poe-gold" href="/privacy">
              privacy policy
            </a>{" "}
            and{" "}
            <a className="text-poe-gold" href="/terms">
              terms
            </a>
            .
          </p>
          <form method="POST" action="/oauth/authorize/decision" className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:gap-3">
            <input type="hidden" name="consent" value={consent} />
            <Button type="submit" name="decision" value="deny" variant="ghost" className="w-full sm:w-auto">
              Deny
            </Button>
            <Button type="submit" name="decision" value="approve" variant="primary" className="w-full sm:w-auto">
              Approve
            </Button>
          </form>
          <p className="mt-4 break-all text-xs text-poe-muted">Authorization server: {issuerFromAppUrl(env.appUrl())}</p>
        </Card>
      </div>
    </main>
  );
}
