"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Globe } from "lucide-react";
import { localeCookieName, localeLabels, locales, type Locale } from "@/lib/i18n";

export function LanguageSwitcher({
  locale,
  label,
}: {
  locale: Locale;
  label: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function changeLocale(nextLocale: Locale) {
    setOpen(false);
    if (nextLocale === locale) return;
    document.cookie = `${localeCookieName}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[image:var(--button-secondary)] px-2.5 text-[0.8125rem] font-medium text-foreground whitespace-nowrap transition-[background-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none hover:bg-[image:var(--button-secondary-hover)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 sm:px-3.5"
      >
        <Globe className="size-3.5 text-muted-foreground" aria-hidden="true" />
        <span className="sm:hidden">{locale.toUpperCase()}</span>
        <span className="hidden sm:inline">{localeLabels[locale]}</span>
        <ChevronDown
          className={`size-3.5 text-muted-foreground transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      <div
        role="listbox"
        aria-label={label}
        className={`absolute right-0 z-50 mt-1.5 min-w-44 origin-top-right rounded-2xl bg-surface-raised p-1 text-foreground shadow-[0_16px_40px_-12px_rgb(0_0_0/0.7)] outline-none transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
          open
            ? "pointer-events-auto scale-100 opacity-100"
            : "pointer-events-none scale-[0.97] opacity-0"
        }`}
      >
        {locales.map((option) => {
          const active = option === locale;
          return (
            <button
              key={option}
              type="button"
              role="option"
              aria-selected={active}
              onClick={() => changeLocale(option)}
              className={`relative flex w-full cursor-default items-center justify-between gap-2.5 rounded-xl py-1.5 ps-2.5 pe-3 text-left text-[0.8125rem] outline-none select-none transition-colors ${
                active
                  ? "bg-foreground/[0.07] text-foreground"
                  : "text-foreground/85 hover:bg-foreground/[0.07] hover:text-foreground"
              }`}
            >
              <span>{localeLabels[option]}</span>
              <Check
                className={`size-3.5 transition-all duration-150 ${
                  active ? "scale-100 opacity-100 text-brand" : "scale-50 opacity-0"
                }`}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
