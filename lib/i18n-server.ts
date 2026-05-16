import { cookies, headers } from "next/headers";
import { defaultLocale, dictionaries, isLocale, localeCookieName, type Dictionary, type Locale } from "@/lib/i18n";

function localeFromAcceptLanguage(headerValue: string | null): Locale {
  if (!headerValue) return defaultLocale;

  const accepted = headerValue
    .split(",")
    .map((part) => part.trim().split(";")[0]?.toLowerCase())
    .filter(Boolean);

  for (const language of accepted) {
    const base = language.split("-")[0];
    if (isLocale(base)) return base;
  }

  return defaultLocale;
}

export async function getLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const savedLocale = cookieStore.get(localeCookieName)?.value;
  if (isLocale(savedLocale)) return savedLocale;

  const requestHeaders = await headers();
  return localeFromAcceptLanguage(requestHeaders.get("accept-language"));
}

export async function getDictionary(locale?: Locale): Promise<Dictionary> {
  return dictionaries[locale ?? (await getLocale())];
}
