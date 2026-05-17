import Link from "next/link";
import { ArrowRight, ExternalLink, MessageSquare } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/language-switcher";
import { HeroCoin3DClient } from "@/components/HeroCoin3DClient";
import { LiveDemoSection } from "@/components/LiveDemoSection";
import { SiteLogo } from "@/components/site-logo";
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
            <a
              href="https://chatgpt.com/g/g-6a089cde4f58819194cb855c60449cd6-path-of-exile-2-ai"
              target="_blank"
              rel="noopener noreferrer"
            >
              {common.openInChatGPT}
              <ExternalLink className="ml-1 h-3 w-3" aria-hidden="true" />
            </a>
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
          <Badge variant="gold" className="mb-6">
            {home.badge}
          </Badge>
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
              <a
                href="https://chatgpt.com/g/g-6a089cde4f58819194cb855c60449cd6-path-of-exile-2-ai"
                target="_blank"
                rel="noopener noreferrer"
              >
                {common.openInChatGPT}
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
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
        <p className="mb-3 text-xs font-semibold uppercase tracking-poe-widest text-poe-gold">
          {home.questionEyebrow}
        </p>
        <h2 className="mb-10 text-2xl font-bold text-poe-text">
          {home.questionTitle}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {home.exampleQuestions.map((question) => (
            <a
              key={question}
              href={`https://chatgpt.com/g/g-6a089cde4f58819194cb855c60449cd6-path-of-exile-2-ai?prompt=${encodeURIComponent(question)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start gap-3 rounded-md border border-poe-border bg-poe-raised p-4 shadow-poe-md transition-colors duration-200 hover:border-poe-gold/40 hover:bg-poe-overlay"
            >
              <MessageSquare
                className="mt-0.5 h-4 w-4 shrink-0 text-poe-gold opacity-60 transition-opacity group-hover:opacity-100"
                aria-hidden="true"
              />
              <span className="text-sm leading-6 text-poe-muted transition-colors group-hover:text-poe-text">
                &ldquo;{question}&rdquo;
              </span>
            </a>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6">
        <div className="h-px bg-gradient-to-r from-transparent via-poe-border to-transparent" />
      </div>

      <LiveDemoSection
        eyebrow={home.demoEyebrow}
        title={home.demoTitle}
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
        <p className="mb-3 text-xs font-semibold uppercase tracking-poe-widest text-poe-gold">
          {home.stepEyebrow}
        </p>
        <h2 className="mb-10 text-2xl font-bold text-poe-text">{home.stepTitle}</h2>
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

      <section className="mx-auto w-full max-w-6xl px-6 pb-16">
        <div className="relative overflow-hidden rounded-md border border-poe-border bg-poe-raised p-8 text-center shadow-poe-md">
          <div
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
            style={{
              background: "radial-gradient(ellipse at 50% 0%, rgba(255,90,46,0.12) 0%, rgba(159,31,20,0.06) 36%, transparent 64%)",
            }}
          />
          <p className="relative mb-2 text-xs font-semibold uppercase tracking-poe-widest text-poe-gold">
            {home.ctaEyebrow}
          </p>
          <h2 className="relative mb-2 text-2xl font-bold text-poe-text">
            {home.ctaTitle}
          </h2>
          <p className="relative mb-6 text-sm text-poe-muted">{home.ctaBody}</p>
          <div className="relative flex flex-wrap justify-center gap-3">
            <Button asChild variant="primary">
              <a
                href="https://chatgpt.com/g/g-6a089cde4f58819194cb855c60449cd6-path-of-exile-2-ai"
                target="_blank"
                rel="noopener noreferrer"
              >
                {common.openInChatGPT}
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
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
