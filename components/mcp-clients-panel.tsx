"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Dictionary } from "@/lib/i18n";

const MCP_CLIENTS = [
  {
    name: "ChatGPT",
    badge: "Plugin / MCP",
    steps: "Settings → Apps / Connectors → Add MCP Server → cole a URL acima e autorize via OAuth."
  },
  {
    name: "Claude",
    badge: "Claude.ai / Desktop",
    steps: "Settings → Connectors → Add custom connector → cole a URL /api/mcp e conclua o login OAuth."
  },
  {
    name: "Gemini",
    badge: "MCP / CLI",
    steps: "Adicione o servidor MCP Streamable HTTP apontando para /api/mcp com autenticação OAuth 2.1."
  },
  {
    name: "Grokbot / Custom",
    badge: "Streamable HTTP",
    steps: "Configure o cliente MCP compatível com HTTP + OAuth 2.1 (/.well-known/oauth-protected-resource/api/mcp)."
  }
];

export function McpClientsPanel({
  dictionary,
  appUrl
}: {
  dictionary: Dictionary;
  appUrl: string;
}) {
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState(() => appUrl.replace(/\/+$/, ""));

  useEffect(() => {
    if (typeof window !== "undefined" && window.location?.origin) {
      setOrigin(window.location.origin.replace(/\/+$/, ""));
    }
  }, []);

  const mcpUrl = `${origin}/api/mcp`;

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(mcpUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable.
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-poe-gold" aria-hidden="true" />
            <h2 className="text-xl font-bold text-poe-text">{dictionary.dashboard.mcpTitle}</h2>
          </div>
          <p className="mt-1 text-sm text-poe-muted">{dictionary.dashboard.mcpSubtitle}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded border border-poe-border bg-poe-overlay px-4 py-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-poe-wider text-poe-rust">
            {dictionary.dashboard.mcpEndpointLabel}
          </p>
          <p className="mt-1 font-mono text-sm text-poe-gold select-all">{mcpUrl}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={copyUrl}>
          {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied ? dictionary.dashboard.copied : dictionary.dashboard.copyCode}
        </Button>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {MCP_CLIENTS.map((client) => (
          <div
            key={client.name}
            className="rounded border border-poe-border bg-poe-overlay p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-poe-text">{client.name}</h3>
              <Badge variant="default">{client.badge}</Badge>
            </div>
            <p className="mt-2 text-xs leading-5 text-poe-muted">{client.steps}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}
