"use client";

import { useRouter } from "next/navigation";
import { localeCookieName, localeLabels, locales, type Locale } from "@/lib/i18n";

export function LanguageSwitcher({
  locale,
  label,
}: {
  locale: Locale;
  label: string;
}) {
  const router = useRouter();

  function changeLocale(nextLocale: string) {
    document.cookie = `${localeCookieName}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return (
    <label className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-poe-wider text-poe-muted">
      <span className="sr-only">{label}</span>
      <select
        value={locale}
        onChange={(event) => changeLocale(event.target.value)}
        aria-label={label}
        className="rounded border border-poe-border bg-poe-raised px-2 py-1.5 text-xs font-semibold uppercase tracking-poe-wider text-poe-text outline-none transition-colors hover:border-poe-gold focus:border-poe-gold"
      >
        {locales.map((option) => (
          <option key={option} value={option}>
            {localeLabels[option]}
          </option>
        ))}
      </select>
    </label>
  );
}
