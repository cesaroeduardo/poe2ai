"use client";

import { useEffect, useState } from "react";
import { Check, Download, Plug, Rocket, Sparkles, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Inset, Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { NumberPopIn, Tooltip } from "@/components/ui/transitions";
import { CopyPromptButton } from "@/components/CopyPromptButton";
import type { Dictionary, Locale } from "@/lib/i18n";

const DISMISSED_KEY = "luminarch.onboarding.dismissed";
const MCP_DONE_KEY = "luminarch.onboarding.mcpDone";

type Copy = {
  title: string;
  subtitle: string;
  dismiss: string;
  doneBadge: string;
  steps: {
    companionTitle: string;
    companionBody: string;
    characterTitle: string;
    characterBody: string;
    aiTitle: string;
    aiBody: string;
  };
};

function getCopy(locale: Locale): Copy {
  if (locale === "pt") {
    return {
      title: "Primeiros passos",
      subtitle: "Configure o Companion, sincronize seu personagem e conecte qualquer IA via MCP.",
      dismiss: "Ocultar checklist",
      doneBadge: "Tudo pronto",
      steps: {
        companionTitle: "Instalar e logar no Companion",
        companionBody: "Baixe o app para Windows e entre com sua conta para sincronizar Client.txt e itens.",
        characterTitle: "Sincronizar um personagem",
        characterBody: "Conecte sua conta GGG ou cadastre seu personagem pelo Companion.",
        aiTitle: "Conectar sua IA via MCP",
        aiBody: "Copie o prompt guiado e cole no ChatGPT, Claude, Gemini ou Grok.",
      },
    };
  }
  if (locale === "es") {
    return {
      title: "Primeros pasos",
      subtitle: "Instala Companion, sincroniza tu personaje y conecta cualquier IA via MCP.",
      dismiss: "Ocultar checklist",
      doneBadge: "Todo listo",
      steps: {
        companionTitle: "Instalar e iniciar sesion en Companion",
        companionBody: "Descarga la app para Windows e inicia sesion para sincronizar Client.txt y objetos.",
        characterTitle: "Sincronizar un personaje",
        characterBody: "Conecta tu cuenta GGG o agrega tu personaje desde Companion.",
        aiTitle: "Conectar tu IA via MCP",
        aiBody: "Copia el prompt guiado y pegalo en ChatGPT, Claude, Gemini o Grok.",
      },
    };
  }
  if (locale === "fr") {
    return {
      title: "Demarrage rapide",
      subtitle: "Installez Companion, synchronisez votre personnage et connectez votre IA via MCP.",
      dismiss: "Masquer la checklist",
      doneBadge: "Pret",
      steps: {
        companionTitle: "Installer et connecter Companion",
        companionBody: "Telechargez l'app Windows et connectez-vous pour synchroniser Client.txt et vos objets.",
        characterTitle: "Synchroniser un personnage",
        characterBody: "Connectez votre compte GGG ou ajoutez un personnage via Companion.",
        aiTitle: "Connecter votre IA via MCP",
        aiBody: "Copiez le prompt guide et collez-le dans ChatGPT, Claude, Gemini ou Grok.",
      },
    };
  }
  return {
    title: "Getting started",
    subtitle: "Install Companion, sync your character, and connect any AI model via MCP.",
    dismiss: "Hide checklist",
    doneBadge: "All set",
    steps: {
      companionTitle: "Install and sign in to Companion",
      companionBody: "Download the Windows app and sign in to sync Client.txt and items automatically.",
      characterTitle: "Sync a character",
      characterBody: "Connect your GGG account or add a character in the Companion app.",
      aiTitle: "Connect your AI via MCP",
      aiBody: "Copy the guided setup prompt and paste it into ChatGPT, Claude, Gemini, or Grok.",
    },
  };
}

export function OnboardingChecklist({
  locale,
  dictionary,
  appUrl,
  hasCompanionDevice,
  hasCharacter,
  gggConnected,
}: {
  locale: Locale;
  dictionary: Dictionary;
  appUrl: string;
  hasCompanionDevice: boolean;
  hasCharacter: boolean;
  gggConnected: boolean;
}) {
  const [dismissed, setDismissed] = useState(false);
  const [mcpDone, setMcpDone] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(DISMISSED_KEY) === "1");
      setMcpDone(window.localStorage.getItem(MCP_DONE_KEY) === "1");
    } catch {
      // Ignore storage errors.
    }
    setHydrated(true);
  }, []);

  if (!hydrated || dismissed) return null;

  const copy = getCopy(locale);
  const completedCount =
    (hasCompanionDevice ? 1 : 0) + (hasCharacter ? 1 : 0) + (mcpDone ? 1 : 0);
  const allDone = completedCount === 3;

  function handleDismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // Ignore storage errors.
    }
  }

  function markMcpDone() {
    setMcpDone(true);
    try {
      window.localStorage.setItem(MCP_DONE_KEY, "1");
    } catch {
      // Ignore storage errors.
    }
  }

  const steps = [
    {
      num: "01",
      title: copy.steps.companionTitle,
      body: copy.steps.companionBody,
      done: hasCompanionDevice,
      action: !hasCompanionDevice ? (
        <Button asChild variant="primary" size="sm">
          <a href="/api/companion/download">
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {dictionary.common.downloadCompanion}
          </a>
        </Button>
      ) : null,
    },
    {
      num: "02",
      title: copy.steps.characterTitle,
      body: copy.steps.characterBody,
      done: hasCharacter,
      action:
        !hasCharacter && !gggConnected ? (
          <Button asChild variant="ghost" size="sm">
            <a href="/api/auth/ggg/start">
              <Plug className="h-3.5 w-3.5" aria-hidden="true" />
              {dictionary.dashboard.connectGgg}
            </a>
          </Button>
        ) : null,
    },
    {
      num: "03",
      title: copy.steps.aiTitle,
      body: copy.steps.aiBody,
      done: mcpDone,
      action: (
        <span onClick={markMcpDone} className="inline-flex">
          <CopyPromptButton
            label={dictionary.common.openInChatGPT}
            copiedLabel={dictionary.common.promptCopied}
            locale={locale}
            appUrl={appUrl}
            variant={mcpDone ? "ghost" : "primary"}
            size="sm"
          />
        </span>
      ),
    },
  ];

  return (
    <Shell>
      <ShellHeader
        icon={allDone ? Sparkles : Rocket}
        title={copy.title}
        subtitle={copy.subtitle}
        badge={
          <Badge variant={allDone ? "success" : "gold"} showIcon={allDone}>
            {allDone ? (
              copy.doneBadge
            ) : (
              <>
                <NumberPopIn value={completedCount} />
                <span>/3</span>
              </>
            )}
          </Badge>
        }
        aside={
          <Tooltip content={copy.dismiss}>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label={copy.dismiss}
              className="inline-flex size-8 items-center justify-center rounded-full bg-white/[0.06] text-muted-foreground transition-colors hover:bg-white/[0.12] hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </Tooltip>
        }
      />

      <Panel className="space-y-3 p-3.5">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]" aria-hidden="true">
          <div
            className="h-full rounded-full bg-white transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: `${(completedCount / 3) * 100}%` }}
          />
        </div>

        <div className="grid gap-2.5 md:grid-cols-3">
          {steps.map((step) => (
            <Inset
              key={step.num}
              className={`flex flex-col justify-between gap-3 p-4 transition-colors ${
                step.done ? "bg-emerald-500/[0.06]" : ""
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-muted-foreground">
                    {step.num}
                  </span>
                  <span
                    className={`inline-flex size-5 items-center justify-center rounded-full transition-colors ${
                      step.done
                        ? "bg-emerald-500/20 text-emerald-400"
                        : "bg-white/[0.06] text-zinc-600"
                    }`}
                    aria-hidden="true"
                  >
                    <Check className="h-3 w-3" />
                  </span>
                </div>
                <h3
                  className={`mt-2 text-sm font-semibold ${
                    step.done ? "text-emerald-300" : "text-white"
                  }`}
                >
                  {step.title}
                </h3>
                <p className="mt-1 text-xs leading-5 text-poe-muted">{step.body}</p>
              </div>
              {step.action && <div className="pt-1">{step.action}</div>}
            </Inset>
          ))}
        </div>
      </Panel>
    </Shell>
  );
}
