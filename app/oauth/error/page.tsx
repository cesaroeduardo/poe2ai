import { Card } from "@/components/ui/card";
import { SiteLogo } from "@/components/site-logo";

export const dynamic = "force-dynamic";

export default async function OauthErrorPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; error_description?: string }>;
}) {
  const params = await searchParams;
  const code = params.error ?? "invalid_request";
  const description = params.error_description ?? "The authorization request could not be completed.";

  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-10">
      <div className="w-full max-w-lg">
        <SiteLogo className="mb-6" />
        <Card>
          <h1 className="text-2xl font-bold text-poe-text">Luminarch could not connect</h1>
          <p className="mt-3 text-sm leading-6 text-poe-muted">{description}</p>
          <p className="mt-3 text-xs uppercase tracking-wide text-poe-muted">{code}</p>
        </Card>
      </div>
    </main>
  );
}
