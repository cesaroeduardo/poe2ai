"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { playWebUiSound } from "@/lib/ui-sounds";
import type { Locale } from "@/lib/i18n";

const COMPANION_RELEASES_URL = "https://github.com/cesaroeduardo/poe2ai/releases/latest";

function buildSetupPrompt(locale: Locale, origin: string): string {
  const base = origin.replace(/\/+$/, "");
  const mcpUrl = `${base}/api/mcp`;
  const signupUrl = `${base}/login`;

  if (locale === "pt") {
    return `Quero conectar o LuminarchAI (meu assistente de Path of Exile 2) a você via MCP. Me guie passo a passo, de forma clara e direta, para concluir a configuração abaixo:

1. Instalar o servidor MCP do LuminarchAI neste cliente de IA:
   - URL do MCP (Streamable HTTP + OAuth 2.1): ${mcpUrl}
   - Me diga exatamente onde clicar neste aplicativo/plataforma para adicionar este servidor MCP customizado e concluir a autorização OAuth.

2. Criar minha conta gratuita no LuminarchAI:
   - Acesse: ${signupUrl}
   - Crie uma conta com e-mail e senha (ou faça login se já tiver) para liberar a sincronização com o MCP.

3. Baixar e configurar o Luminarch Companion (Windows / macOS):
   - Download da versão mais recente: ${COMPANION_RELEASES_URL}
   - Abra o app, faça login com o mesmo e-mail e senha da sua conta LuminarchAI.
   - O Companion detecta automaticamente o Client.txt do Path of Exile 2 (sem overlay e 100% dentro das regras da GGG) e permite colar itens do jogo com Ctrl+Alt+C para sincronizar seu personagem, inventário, mapa atual e sessão.

Assim que eu confirmar que o MCP está conectado, use as ferramentas do LuminarchAI para ler meu personagem ativo, equipamentos e área atual e me diga qual é o próximo melhor upgrade para minha build.`;
  }

  if (locale === "es") {
    return `Quiero conectar LuminarchAI (mi asistente de Path of Exile 2) contigo vía MCP. Guíame paso a paso para completar la configuración:

1. Instalar el servidor MCP de LuminarchAI en este cliente de IA:
   - URL del MCP (Streamable HTTP + OAuth 2.1): ${mcpUrl}
   - Indícame exactamente dónde hacer clic en esta app/plataforma para agregar este servidor MCP personalizado y completar la autorización OAuth.

2. Crear mi cuenta gratuita en LuminarchAI:
   - Abre: ${signupUrl}
   - Crea una cuenta con correo y contraseña (o inicia sesión) para habilitar la sincronización MCP.

3. Descargar y configurar Luminarch Companion (Windows / macOS):
   - Descarga la última versión: ${COMPANION_RELEASES_URL}
   - Inicia sesión con el mismo correo y contraseña de tu cuenta LuminarchAI.
   - Companion detecta automáticamente el archivo Client.txt de Path of Exile 2 (sin overlay, 100% compatible con los términos de GGG) y sincroniza tu personaje, equipo copiado con Ctrl+Alt+C y progreso actual.

Cuando confirme que el MCP está conectado, usa las herramientas de LuminarchAI para inspeccionar mi personaje activo, equipo y zona actual y recomendarme el siguiente mejor upgrade.`;
  }

  if (locale === "fr") {
    return `Je veux connecter LuminarchAI (mon assistant Path of Exile 2) à toi via MCP. Guide-moi étape par étape pour terminer la configuration :

1. Installer le serveur MCP LuminarchAI dans ce client IA :
   - URL MCP (Streamable HTTP + OAuth 2.1) : ${mcpUrl}
   - Explique-moi exactement où cliquer dans cette application pour ajouter ce serveur MCP personnalisé et terminer l'autorisation OAuth.

2. Créer mon compte gratuit LuminarchAI :
   - Ouvre : ${signupUrl}
   - Crée un compte avec email et mot de passe (ou connecte-toi) pour activer la synchronisation MCP.

3. Télécharger et configurer Luminarch Companion (Windows / macOS) :
   - Téléchargement : ${COMPANION_RELEASES_URL}
   - Connecte-toi avec le même email et mot de passe LuminarchAI.
   - Companion détecte automatiquement le Client.txt de Path of Exile 2 (sans overlay, 100% conforme aux règles GGG) et synchronise ton personnage, ton équipement copié via Ctrl+Alt+C et ta progression.

Dès que je confirme que le MCP est connecté, utilise les outils LuminarchAI pour analyser mon personnage actif, mon équipement et ma zone actuelle afin de me conseiller le meilleur upgrade.`;
  }

  return `I want to connect LuminarchAI (my Path of Exile 2 AI assistant) to you via MCP. Please guide me step by step to complete the setup below:

1. Install the LuminarchAI MCP Server in this AI client:
   - MCP Server URL (Streamable HTTP + OAuth 2.1): ${mcpUrl}
   - Tell me exactly where to click in this app/platform to add this custom MCP server and complete the OAuth login.

2. Create my free LuminarchAI account:
   - Open: ${signupUrl}
   - Sign up with email and password (or sign in if I already have an account) to enable MCP sync.

3. Download and set up Luminarch Companion (Windows / macOS):
   - Latest release download: ${COMPANION_RELEASES_URL}
   - Launch the app and sign in with the same LuminarchAI email and password.
   - Companion automatically reads Path of Exile 2's Client.txt (no overlay, 100% GGG ToS compliant) and lets me copy items with Ctrl+Alt+C to sync my character, equipped gear, current area, and session stats.

Once I confirm the MCP is connected, use the LuminarchAI tools to inspect my active character, gear, and current area, and recommend the highest-impact upgrade for my build.`;
}

export function CopyPromptButton({
  label,
  copiedLabel,
  locale,
  appUrl,
  variant = "primary",
  size = "default",
}: {
  label: string;
  copiedLabel: string;
  locale: Locale;
  appUrl: string;
  variant?: "primary" | "ghost" | "danger";
  size?: "default" | "sm";
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const origin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : appUrl;
    const prompt = buildSetupPrompt(locale, origin);

    try {
      await navigator.clipboard.writeText(prompt);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = prompt;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }

    playWebUiSound("success");
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  }

  const iconBox = size === "sm" ? "h-3 w-3" : "h-4 w-4";

  return (
    <Button type="button" variant={variant} size={size} onClick={handleCopy}>
      <span className={`relative inline-flex items-center justify-center ${iconBox}`} aria-hidden="true">
        <Copy
          className={`absolute inset-0 ${iconBox} transition-all duration-200 ease-out ${
            copied ? "scale-50 opacity-0 blur-[3px]" : "scale-100 opacity-100 blur-0"
          }`}
        />
        <Check
          className={`absolute inset-0 ${iconBox} transition-all duration-200 ease-out ${
            copied ? "scale-100 opacity-100 blur-0" : "scale-50 opacity-0 blur-[3px]"
          }`}
        />
      </span>
      {copied ? copiedLabel : label}
    </Button>
  );
}
