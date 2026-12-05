import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/dashboard-client";
import { LanguageSwitcher } from "@/components/language-switcher";
import { SiteLogo } from "@/components/site-logo";
import { SignOutButton } from "@/components/sign-out-button";
import { SoundToggle } from "@/components/UiSoundProvider";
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
    <main className="min-h-screen overflow-x-hidden px-4 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2 sm:mb-8 sm:gap-4">
          <SiteLogo />
          <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-3">
            <SoundToggle />
            <LanguageSwitcher locale={locale} label={dictionary.common.language} />
            <SignOutButton label={dictionary.common.signOut} mockMode={isMockMode()} />
          </div>
        </div>
        <DashboardClient
          userId={user.id}
          email={user.email ?? ""}
          appUrl={env.appUrl()}
          locale={locale}
          dictionary={dictionary}
        />
      </div>
    </main>
  );
}
