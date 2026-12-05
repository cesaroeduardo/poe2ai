import { LanguageSwitcher } from "@/components/language-switcher";
import { SiteLogo } from "@/components/site-logo";
import { getDictionary, getLocale } from "@/lib/i18n-server";

export default async function PrivacyPage() {
  const locale = await getLocale();
  const dictionary = await getDictionary(locale);

  return (
    <main className="min-h-screen px-4 py-8 sm:px-6 sm:py-10">
      <article className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between gap-3">
          <SiteLogo />
          <LanguageSwitcher locale={locale} label={dictionary.common.language} />
        </div>
        <h1 className="mt-6 text-3xl font-bold text-stone-50 sm:text-4xl">{dictionary.privacy.title}</h1>
        <p className="mt-3 text-sm text-stone-400">{dictionary.privacy.lastUpdated}</p>

        <div className="mt-8 space-y-6 text-sm leading-7 text-stone-300">
          {dictionary.privacy.sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-xl font-semibold text-stone-50">{section.title}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="mt-2">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
