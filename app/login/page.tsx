import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getCurrentUser } from "@/lib/auth";
import { isMockMode } from "@/lib/ggg/mock";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/language-switcher";
import { SiteLogo } from "@/components/site-logo";
import { getDictionary, getLocale } from "@/lib/i18n-server";
import { safeNextPath } from "@/lib/http/safe-next";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const nextPath = safeNextPath((await searchParams).next);
  const user = await getCurrentUser();
  if (user) redirect(nextPath);

  const mockMode = isMockMode();
  const locale = await getLocale();
  const dictionary = await getDictionary(locale);

  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <SiteLogo className="mb-4" />
            <h1 className="text-3xl font-bold text-poe-text">{dictionary.login.title}</h1>
            <p className="mt-2 text-sm leading-6 text-poe-muted">
              {dictionary.login.body}
            </p>
          </div>
          <LanguageSwitcher locale={locale} label={dictionary.common.language} />
        </div>

        <Card>
          {mockMode ? (
            <div className="space-y-4">
              <form method="POST" action="/api/auth/mock">
                <input type="hidden" name="next" value={nextPath} />
                <Button type="submit" variant="primary" className="w-full">
                  {dictionary.login.mockSignIn}
                </Button>
              </form>
              <p className="text-center text-xs text-poe-rust">
                {dictionary.login.mockMode}
              </p>
            </div>
          ) : (
            <AuthForm dictionary={dictionary} nextPath={nextPath} />
          )}
        </Card>
      </div>
    </main>
  );
}
