import Link from "next/link";
import { ArrowRight, Download } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/language-switcher";
import { HeroCoin3DClient } from "@/components/HeroCoin3DClient";
import { VoiceSessionDemoSection } from "@/components/VoiceSessionDemoSection";
import { SiteLogo } from "@/components/site-logo";
import { McpCopyControls } from "@/components/mcp-copy-controls";
import { env } from "@/lib/env";
import { QuestionCard } from "@/components/QuestionCard";
import { SoundToggle } from "@/components/UiSoundProvider";
import { Badge } from "@/components/ui/badge";
import { Inset, Panel, Shell } from "@/components/ui/surface";
import { NumberPopIn } from "@/components/ui/transitions";
import { getDictionary, getLocale } from "@/lib/i18n-server";

export default async function HomePage() {
  const user = await getCurrentUser();
  const locale = await getLocale();
  const dictionary = await getDictionary(locale);
  const { common, home } = dictionary;

  return (
    <main className="min-h-screen overflow-x-hidden bg-poe-base text-poe-text">
      <nav className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 py-4 sm:px-6 sm:py-6">
        <SiteLogo />
        <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-3">
          <SoundToggle />
          <LanguageSwitcher locale={locale} label={common.language} />
          <Button asChild variant="ghost" size="sm" className="px-2.5 sm:px-3.5">
            <Link href={user ? "/dashboard" : "/login"}>
              {user ? common.dashboard : common.signIn}
            </Link>
          </Button>
        </div>
      </nav>

      <section className="relative mx-auto grid min-h-[420px] w-full max-w-6xl grid-cols-1 items-center overflow-visible px-4 pb-10 pt-6 sm:min-h-[500px] sm:px-6 sm:pb-12 sm:pt-8 md:min-h-[560px] md:grid-cols-[minmax(0,1fr)_280px] md:pt-4 lg:min-h-[620px] lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="pointer-events-none absolute right-[-150px] top-[-40px] z-0 h-[420px] w-[420px] opacity-35 sm:right-[-160px] sm:top-[-70px] sm:h-[580px] sm:w-[580px] sm:opacity-55 md:inset-y-[-100px] md:right-[-240px] md:h-[760px] md:w-[760px] md:opacity-85 lg:inset-y-[-120px] lg:right-[-220px] lg:h-[980px] lg:w-[980px] lg:opacity-95">
          <div
            className="absolute inset-0"
            aria-hidden="true"
            style={{
              background:
                "radial-gradient(ellipse 58% 60% at 52% 50%, rgba(255,255,255,0.08) 0%, rgba(161,161,170,0.04) 42%, transparent 72%)",
            }}
          />
          <HeroCoin3DClient className="absolute inset-0" />
        </div>

        <div
          className="pointer-events-none absolute inset-0 z-[5] md:hidden"
          aria-hidden="true"
          style={{
            background:
              "linear-gradient(90deg, rgba(9,9,11,0.88) 0%, rgba(9,9,11,0.68) 58%, rgba(9,9,11,0.18) 100%)",
          }}
        />

        <div className="relative z-10">
          <h1 className="text-[2.25rem] font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl md:text-5xl lg:text-7xl lg:leading-[1.06]">
            {home.headlinePrefix}
            <br />
            <span className="text-poe-gold">{home.headlineHighlight}</span>
          </h1>
          <p className="mt-4 max-w-lg text-base leading-7 text-poe-muted sm:mt-6 sm:text-lg sm:leading-8">
            {home.heroBody}
          </p>
          <div className="mt-7 flex flex-col gap-2.5 sm:mt-10 sm:flex-row sm:flex-wrap sm:gap-3">
            <Button asChild variant="primary" className="w-full sm:w-auto">
              <a href="/api/companion/download">
                <Download className="h-4 w-4" aria-hidden="true" />
                {common.downloadCompanion}
              </a>
            </Button>
            <Button asChild variant="ghost" className="w-full sm:w-auto">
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
                "radial-gradient(ellipse 60% 80% at 50% 60%, rgba(255,255,255,0.08) 0%, rgba(161,161,170,0.04) 42%, transparent 72%)",
            }}
          />
          <div
            className="absolute bottom-0 left-1/2 h-32 w-4/5 -translate-x-1/2"
            aria-hidden="true"
            style={{
              background: "radial-gradient(ellipse at center, rgba(255,255,255,0.07) 0%, transparent 70%)",
              filter: "blur(12px)",
            }}
          />
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="h-px bg-gradient-to-r from-transparent via-poe-border to-transparent" />
      </div>

      <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14 md:py-16">
        <Shell>
          <Panel className="p-3 sm:p-3.5">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {home.exampleQuestions.map((question) => (
                <QuestionCard key={question} question={question} />
              ))}
            </div>
          </Panel>
        </Shell>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="h-px bg-gradient-to-r from-transparent via-poe-border to-transparent" />
      </div>

      <VoiceSessionDemoSection
        locale={locale}
        userLabel={home.demoUserLabel}
        aiLabel={home.demoAiLabel}
        userMessage={home.demoUserMessage}
        aiMessage={home.demoAiMessage}
        userMessage2={home.demoUserMessage2}
        aiMessage2={home.demoAiMessage2}
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="h-px bg-gradient-to-r from-transparent via-poe-border to-transparent" />
      </div>

      <section id="mcp" className="mx-auto w-full max-w-6xl scroll-mt-6 px-4 py-10 sm:px-6 sm:py-14 md:py-16">
        <Shell>
          <Panel className="p-3 sm:p-3.5">
            <div className="grid gap-3 md:grid-cols-3">
              {home.steps.map((step) => (
                <Inset key={step.number} className="flex flex-col gap-3 p-4 sm:p-5">
                  <div className="flex items-center justify-between">
                    <Badge variant="gold" showIcon={false}>
                      <NumberPopIn value={step.number} className="font-mono text-xs font-bold" />
                    </Badge>
                  </div>
                  <div>
                    <h3 className="mb-1.5 text-base font-bold tracking-tight text-white">
                      {step.title}
                    </h3>
                    <p className="text-sm leading-6 text-poe-muted">
                      {step.number === "02" ? common.mcpSetupHelp : step.body}
                    </p>
                  </div>
                  {step.number === "02" && <McpCopyControls appUrl={env.appUrl()} common={common} locale={locale} />}
                </Inset>
              ))}
            </div>
          </Panel>
        </Shell>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="h-px bg-gradient-to-r from-transparent via-poe-border to-transparent" />
      </div>

      <section className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-3 px-4 py-8 text-center sm:flex-row sm:flex-wrap sm:gap-4 sm:px-6 sm:py-10">
        <span className="text-sm font-medium text-poe-muted">{home.worksWithLabel}</span>
        <div className="t-avatar-group">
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
              bg: "bg-[#102448]",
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
              bg: "bg-[#151617]",
              icon: (
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="currentColor" aria-hidden="true">
                  <path d="M9.27 15.29l7.978-5.897c.391-.29.95-.177 1.137.272.98 2.369.542 5.215-1.41 7.169-1.951 1.954-4.667 2.382-7.149 1.406l-2.711 1.257c3.889 2.661 8.611 2.003 11.562-.953 2.341-2.344 3.066-5.539 2.388-8.42l.006.007c-.983-4.232.242-5.924 2.75-9.383.06-.082.12-.164.179-.248l-3.301 3.305v-.01L9.267 15.292M7.623 16.723c-2.792-2.67-2.31-6.801.071-9.184 1.761-1.763 4.647-2.483 7.166-1.425l2.705-1.25a7.808 7.808 0 00-1.829-1A8.975 8.975 0 005.984 5.83c-2.533 2.536-3.33 6.436-1.962 9.764 1.022 2.487-.653 4.246-2.34 6.022-.599.63-1.199 1.259-1.682 1.925l7.62-6.815" />
                </svg>
              ),
            },
          ].map((ai) => (
            <div
              key={ai.name}
              tabIndex={0}
              aria-label={ai.name}
              className={`t-avatar-item t-tooltip-wrap flex h-11 w-11 cursor-default items-center justify-center rounded-full border-2 border-poe-base ${ai.bg} ring-1 ring-poe-border shadow-poe-sm outline-none hover:ring-white/80 focus-visible:ring-2 focus-visible:ring-white`}
            >
              {ai.icon}
              <span role="tooltip" data-side="top" className="t-tooltip">
                {ai.name}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6 sm:pb-16">
        <Shell>
          <Panel className="relative overflow-hidden p-6 text-center sm:p-10">
            <div
              className="pointer-events-none absolute inset-0"
              aria-hidden="true"
              style={{
                background:
                  "radial-gradient(ellipse at 50% 0%, rgba(255,255,255,0.07) 0%, rgba(161,161,170,0.03) 36%, transparent 64%)",
              }}
            />
            <h2 className="relative mb-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {home.ctaTitle}
            </h2>
            <p className="relative mb-6 text-sm text-poe-muted">{home.ctaBody}</p>
            <div className="relative flex flex-col justify-center gap-2.5 sm:flex-row sm:flex-wrap sm:gap-3">
              <Button asChild variant="primary" className="w-full sm:w-auto">
                <a href="/api/companion/download">
                  <Download className="h-4 w-4" aria-hidden="true" />
                  {common.downloadCompanion}
                </a>
              </Button>
              <Button asChild variant="ghost" className="w-full sm:w-auto">
                <Link href={user ? "/dashboard" : "/login"}>
                  {user ? common.myDashboard : common.connectAccount}
                </Link>
              </Button>
            </div>
          </Panel>
        </Shell>
      </section>

      <footer className="mx-auto w-full max-w-6xl px-4 pb-10 pt-2 text-center sm:px-6">
        <div className="flex flex-col items-center gap-4 sm:gap-5">
          <p className="text-xs text-poe-rust">{home.footer}</p>
          <div className="flex flex-col items-center justify-center gap-y-2 sm:flex-row sm:flex-wrap sm:gap-x-4 sm:gap-y-1">
            <Link
              href="/privacy"
              className="text-xs text-poe-rust transition-colors hover:text-poe-gold"
            >
              {home.privacyLink}
            </Link>
            <span className="hidden text-xs text-poe-border sm:inline" aria-hidden="true">·</span>
            <a
              href="https://twitter.com/reidophotoshops"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-poe-rust transition-colors hover:text-poe-text"
            >
              Made with ♥ by @reidophotoshops
            </a>
            <span className="hidden text-xs text-poe-border sm:inline" aria-hidden="true">·</span>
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
