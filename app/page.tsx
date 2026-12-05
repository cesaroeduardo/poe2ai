import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/language-switcher";
import { HeroCoin3DClient } from "@/components/HeroCoin3DClient";
import { LiveDemoSection } from "@/components/LiveDemoSection";
import { SiteLogo } from "@/components/site-logo";
import { QuestionCard } from "@/components/QuestionCard";
import { CopyPromptButton } from "@/components/CopyPromptButton";
import { getDictionary, getLocale } from "@/lib/i18n-server";

export default async function HomePage() {
  const user = await getCurrentUser();
  const locale = await getLocale();
  const dictionary = await getDictionary(locale);
  const { common, home } = dictionary;
  const appUrl = env.appUrl();

  return (
    <main className="min-h-screen overflow-x-hidden bg-poe-base text-poe-text">
      <nav className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <SiteLogo />
        <div className="flex flex-wrap items-center justify-end gap-3">
          <LanguageSwitcher locale={locale} label={common.language} />
          <CopyPromptButton
            label={common.openInChatGPT}
            copiedLabel={common.promptCopied}
            locale={locale}
            appUrl={appUrl}
            variant="ghost"
            size="sm"
          />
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
            <CopyPromptButton
              label={common.openInChatGPT}
              copiedLabel={common.promptCopied}
              locale={locale}
              appUrl={appUrl}
              variant="primary"
            />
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
              name: "ChatGPT (OpenAI)",
              bg: "bg-[#101414]",
              icon: (
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="currentColor" aria-hidden="true">
                  <path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.833-3.387L15.119 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667zm2.01-3.023l-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.795.795 0 0 0-.393.681zm1.097-2.365l2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z" />
                </svg>
              ),
            },
            {
              name: "Claude (Anthropic)",
              bg: "bg-[#1c120d]",
              icon: (
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#D97757]" fill="currentColor" aria-hidden="true">
                  <path d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.97 2.97 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.03.456.898.243.832.091.255h.158V9.01l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.03.049.061 1.549.146.662.036h1.622l3.02.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.81 2.509 2.33.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.62h-.128v.17l.444.649 2.345 3.521.122 1.08-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.53.286-1.9.17-.632-.012-.042-.14.018-1.434 1.967-2.18 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.44-1.882.93-1.086-.006-.158h-.055L4.132 18.56l-1.13.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z" />
                </svg>
              ),
            },
            {
              name: "Gemini (Google)",
              bg: "bg-[#101420]",
              icon: (
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                  <defs>
                    <linearGradient id="gemini-brand-grad" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#4285F4" />
                      <stop offset="52%" stopColor="#9B72CB" />
                      <stop offset="100%" stopColor="#D96570" />
                    </linearGradient>
                  </defs>
                  <path
                    fill="url(#gemini-brand-grad)"
                    d="M12 0C12 6.627 6.627 12 0 12c6.627 0 12 5.373 12 12 0-6.627 5.373-12 12-12-6.627 0-12-5.373-12-12Z"
                  />
                </svg>
              ),
            },
            {
              name: "Grok (xAI)",
              bg: "bg-[#141112]",
              icon: (
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="currentColor" aria-hidden="true">
                  <path d="M9.27 15.29l7.978-5.897c.391-.29.95-.177 1.137.272.98 2.369.542 5.215-1.41 7.169-1.951 1.954-4.667 2.382-7.149 1.406l-2.711 1.257c3.889 2.661 8.611 2.003 11.562-.953 2.341-2.344 3.066-5.539 2.388-8.42l.006.007c-.983-4.232.242-5.924 2.75-9.383.06-.082.12-.164.179-.248l-3.301 3.305v-.01L9.267 15.292M7.623 16.723c-2.792-2.67-2.31-6.801.071-9.184 1.761-1.763 4.647-2.483 7.166-1.425l2.705-1.25a7.808 7.808 0 00-1.829-1A8.975 8.975 0 005.984 5.83c-2.533 2.536-3.33 6.436-1.962 9.764 1.022 2.487-.653 4.246-2.34 6.022-.599.63-1.199 1.259-1.682 1.925l7.62-6.815" />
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
            <CopyPromptButton
              label={common.openInChatGPT}
              copiedLabel={common.promptCopied}
              locale={locale}
              appUrl={appUrl}
              variant="primary"
            />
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
