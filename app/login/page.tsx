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
    <main className="flex min-h-screen items-center justify-center px-4 py-8 sm:px-6 sm:py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <SiteLogo />
            <LanguageSwitcher locale={locale} label={dictionary.common.language} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-poe-text sm:text-3xl">{dictionary.login.title}</h1>
            <p className="mt-1.5 text-sm leading-6 text-poe-muted">
              {dictionary.login.body}
            </p>
          </div>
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
