import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/language-switcher";
import { HeroCoin3DClient } from "@/components/HeroCoin3DClient";
import { LiveDemoSection } from "@/components/LiveDemoSection";
import { SiteLogo } from "@/components/site-logo";
import { QuestionCard } from "@/components/QuestionCard";
import { ChatGPTLink } from "@/components/ChatGPTLink";
import { getDictionary, getLocale } from "@/lib/i18n-server";

export default async function HomePage() {
  const user = await getCurrentUser();
  const locale = await getLocale();
  const dictionary = await getDictionary(locale);
  const { common, home } = dictionary;

  return (
    <main className="min-h-screen overflow-x-hidden bg-poe-base text-poe-text">
      <nav className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <SiteLogo />
        <div className="flex flex-wrap items-center justify-end gap-3">
          <LanguageSwitcher locale={locale} label={common.language} />
          <Button asChild variant="ghost" size="sm">
            <ChatGPTLink
              href="https://chatgpt.com/g/g-6a089cde4f58819194cb855c60449cd6-path-of-exile-2-ai"
              target="_blank"
              rel="noopener noreferrer"
            >
              {common.openInChatGPT}
              <ExternalLink className="ml-1 h-3 w-3" aria-hidden="true" />
            </ChatGPTLink>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href={user ? "/dashboard" : "/login"}>
              {user ? common.dashboard : common.signIn}
            </Link>
          </Button>
        </div>
      </nav>

      <section className="relative mx-auto grid min-h-[560px] w-full max-w-6xl grid-cols-1 items-center overflow-visible px-6 pb-12 pt-8 md:min-h-[620px] md:grid-cols-[minmax(0,1fr)_420px] md:pt-4">
        <div className="pointer-events-none absolute inset-y-[-120px] right-[-260px] z-0 h-[760px] w-[760px] opacity-95 sm:right-[-180px] md:right-[-160px] md:h-[900px] md:w-[900px] lg:right-[-220px] lg:h-[980px] lg:w-[980px]">
          <div
            className="absolute inset-0"
            aria-hidden="true"
            style={{
              background:
                "radial-gradient(ellipse 58% 60% at 52% 50%, rgba(255,90,46,0.18) 0%, rgba(159,31,20,0.08) 42%, transparent 72%)",
            }}
          />
          <HeroCoin3DClient className="absolute inset-0" />
        </div>

        <div className="relative z-10">
          <h1 className="text-5xl font-bold leading-[1.1] tracking-tight text-poe-text md:text-6xl lg:text-7xl">
            {home.headlinePrefix}
            <br />
            <span className="text-poe-gold">{home.headlineHighlight}</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-poe-muted">
            {home.heroBody}
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild variant="primary">
              <ChatGPTLink
                href="https://chatgpt.com/g/g-6a089cde4f58819194cb855c60449cd6-path-of-exile-2-ai"
                target="_blank"
                rel="noopener noreferrer"
              >
                {common.openInChatGPT}
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </ChatGPTLink>
            </Button>
            <Button asChild variant="ghost">
              <Link href={user ? "/dashboard" : "/login"}>
                {user ? common.myDashboard : common.connectAccount}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="pointer-events-none relative z-0 hidden md:block">
          <div
            className="absolute inset-0 -top-20"
            aria-hidden="true"
            style={{
              background:
                "radial-gradient(ellipse 60% 80% at 50% 60%, rgba(255,90,46,0.22) 0%, rgba(159,31,20,0.1) 42%, transparent 72%)",
            }}
          />
          <div
            className="absolute bottom-0 left-1/2 h-32 w-4/5 -translate-x-1/2"
            aria-hidden="true"
            style={{
              background: "radial-gradient(ellipse at center, rgba(255,61,34,0.16) 0%, transparent 70%)",
              filter: "blur(12px)",
            }}
          />
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6">
        <div className="h-px bg-gradient-to-r from-transparent via-poe-border to-transparent" />
      </div>

      <section className="mx-auto w-full max-w-6xl px-6 py-16">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {home.exampleQuestions.map((question) => (
            <QuestionCard key={question} question={question} />
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6">
        <div className="h-px bg-gradient-to-r from-transparent via-poe-border to-transparent" />
      </div>

      <LiveDemoSection
        userLabel={home.demoUserLabel}
        aiLabel={home.demoAiLabel}
        userMessage={home.demoUserMessage}
        aiMessage={home.demoAiMessage}
        userMessage2={home.demoUserMessage2}
        aiMessage2={home.demoAiMessage2}
      />

      <div className="mx-auto max-w-6xl px-6">
        <div className="h-px bg-gradient-to-r from-transparent via-poe-border to-transparent" />
      </div>

      <section className="mx-auto w-full max-w-6xl px-6 py-16">
        <div className="grid gap-6 sm:grid-cols-3">
          {home.steps.map((step, index) => (
            <div key={step.number} className="flex gap-5">
              <div className="flex flex-col items-center">
                <span className="text-2xl font-bold text-poe-gold opacity-40">{step.number}</span>
                <div className="mt-2 w-px flex-1 bg-poe-border" />
              </div>
              <div className="pb-6">
                <h3 className="mb-2 text-base font-semibold text-poe-text">{step.title}</h3>
                <p className="text-sm leading-6 text-poe-muted">{step.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6">
        <div className="h-px bg-gradient-to-r from-transparent via-poe-border to-transparent" />
      </div>

      <section className="mx-auto flex w-full max-w-6xl items-center justify-center gap-4 px-6 py-10">
        <span className="text-sm font-medium text-poe-muted">{home.worksWithLabel}</span>
        <div className="flex items-center -space-x-2.5">
          {[
            {
              name: "ChatGPT",
              bg: "bg-[#101414]",
              icon: (
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#10a37f]" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                  <path d="M12 3a4.5 4.5 0 0 1 4.2 2.9 4.5 4.5 0 0 1 2.9 6.6 4.5 4.5 0 0 1-3.2 6.8 4.5 4.5 0 0 1-7.8 0 4.5 4.5 0 0 1-3.2-6.8 4.5 4.5 0 0 1 2.9-6.6A4.5 4.5 0 0 1 12 3z" />
                  <circle cx="12" cy="12" r="2.2" />
                </svg>
              ),
            },
            {
              name: "Claude",
              bg: "bg-[#1c120d]",
              icon: (
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#d97757]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9M7.5 4.5l9 15M16.5 4.5l-9 15" />
                </svg>
              ),
            },
            {
              name: "Gemini",
              bg: "bg-[#101420]",
              icon: (
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#60a5fa]" fill="currentColor" aria-hidden="true">
                  <path d="M12 2c.6 5.2 4.8 9.4 10 10-5.2.6-9.4 4.8-10 10-.6-5.2-4.8-9.4-10-10 5.2-.6 9.4-4.8 10-10z" />
                </svg>
              ),
            },
            {
              name: "Grokbot",
              bg: "bg-[#141112]",
              icon: (
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-poe-text" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="8" />
                  <path d="M7 17L17 7" />
                </svg>
              ),
            },
          ].map((ai) => (
            <div
              key={ai.name}
              title={ai.name}
              aria-label={ai.name}
              className={`group relative flex h-11 w-11 items-center justify-center rounded-full border-2 border-poe-base ${ai.bg} ring-1 ring-poe-border shadow-poe-sm transition-all duration-200 hover:z-20 hover:-translate-y-2 hover:ring-poe-gold`}
            >
              {ai.icon}
              <span className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded border border-poe-border bg-poe-raised px-2 py-0.5 text-[11px] font-medium text-poe-text opacity-0 shadow-poe-sm transition-opacity duration-150 group-hover:opacity-100">
                {ai.name}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-16">
        <div className="relative overflow-hidden rounded-md border border-poe-border bg-poe-raised p-8 text-center shadow-poe-md">
          <div
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
            style={{
              background: "radial-gradient(ellipse at 50% 0%, rgba(255,90,46,0.12) 0%, rgba(159,31,20,0.06) 36%, transparent 64%)",
            }}
          />
          <h2 className="relative mb-2 text-2xl font-bold text-poe-text">
            {home.ctaTitle}
          </h2>
          <p className="relative mb-6 text-sm text-poe-muted">{home.ctaBody}</p>
          <div className="relative flex flex-wrap justify-center gap-3">
            <Button asChild variant="primary">
              <ChatGPTLink
                href="https://chatgpt.com/g/g-6a089cde4f58819194cb855c60449cd6-path-of-exile-2-ai"
                target="_blank"
                rel="noopener noreferrer"
              >
                {common.openInChatGPT}
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </ChatGPTLink>
            </Button>
            <Button asChild variant="ghost">
              <Link href={user ? "/dashboard" : "/login"}>
                {user ? common.myDashboard : common.connectAccount}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="mx-auto w-full max-w-6xl px-6 pb-10 pt-2 text-center">
        <div className="flex flex-col items-center gap-5">
          <p className="text-xs text-poe-rust">{home.footer}</p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <Link
              href="/privacy"
              className="text-xs text-poe-rust transition-colors hover:text-poe-gold"
            >
              {home.privacyLink}
            </Link>
            <span className="text-poe-border text-xs">·</span>
            <a
              href="https://twitter.com/reidophotoshops"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-poe-rust transition-colors hover:text-poe-text"
            >
              Made with ♥ by @reidophotoshops
            </a>
            <span className="text-poe-border text-xs">·</span>
            <a
              href="https://buymeacoffee.com/reidophotoshops?new=1"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-poe-rust transition-colors hover:text-poe-text"
            >
              ☕ Buy me a coffee
            </a>
          </div>
        </div>
      </footer>
    </main>
  );
}
