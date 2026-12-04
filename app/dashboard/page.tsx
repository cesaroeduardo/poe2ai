import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/dashboard-client";
import { LanguageSwitcher } from "@/components/language-switcher";
import { SiteLogo } from "@/components/site-logo";
import { getCurrentUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { isMockMode } from "@/lib/ggg/mock";
import { getDictionary, getLocale } from "@/lib/i18n-server";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const locale = await getLocale();
  const dictionary = await getDictionary(locale);

  return (
    <main className="min-h-screen px-6 py-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <SiteLogo className="mb-4" />
            <p className="text-xs font-semibold uppercase tracking-poe-widest text-poe-gold">
              {dictionary.common.dashboard}
            </p>
            <h1 className="mt-1 text-3xl font-bold text-poe-text">Luminarch Companion</h1>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3">
            <LanguageSwitcher locale={locale} label={dictionary.common.language} />
            <span className="rounded border border-poe-border px-3 py-1.5 font-mono text-xs text-poe-muted">
              {user.id}
            </span>
          </div>
        </div>
        <DashboardClient
          email={user.email ?? ""}
          mockMode={isMockMode()}
          manualModeEnabled={env.manualModeEnabled()}
          appUrl={env.appUrl()}
          dictionary={dictionary}
        />
      </div>
    </main>
  );
}
