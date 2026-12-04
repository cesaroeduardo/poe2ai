"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { LogOut, Plug, RefreshCw, Unplug } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CompanionPanel } from "@/components/companion-panel";
import { ManualCharacterPanel } from "@/components/manual-character-panel";
import { McpClientsPanel } from "@/components/mcp-clients-panel";
import type { Dictionary } from "@/lib/i18n";

type Status = {
  connected: boolean;
  account?: {
    name: string | null;
    id: string | null;
    scopes: string[] | null;
    connectedAt: string | null;
  };
};

type Character = Record<string, unknown>;

export function DashboardClient({
  email,
  mockMode,
  manualModeEnabled,
  appUrl,
  dictionary,
}: {
  email: string;
  mockMode: boolean;
  manualModeEnabled: boolean;
  appUrl: string;
  dictionary: Dictionary;
}) {
  const [status, setStatus] = useState<Status | null>(null);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [message, setMessage] = useState<{ text: string; type: "error" | "info" } | null>(null);
  const [loading, setLoading] = useState(true);

  const connectionBadge = useMemo(() => {
    if (!status) return <Badge>{dictionary.dashboard.checking}</Badge>;
    return status.connected ? (
      <Badge variant="success">{dictionary.dashboard.connected}</Badge>
    ) : (
      <Badge variant="default">{dictionary.dashboard.disconnected}</Badge>
    );
  }, [dictionary, status]);

  const load = useCallback(async () => {
    setLoading(true);
    setMessage(null);

    const statusRes = await fetch("/api/auth/ggg/status");
    const nextStatus: Status = await statusRes.json();
    setStatus(nextStatus);

    if (nextStatus.connected) {
      const charRes = await fetch("/api/poe/characters");
      const payload = await charRes.json();
      setCharacters(Array.isArray(payload.characters) ? payload.characters : []);
      if (!charRes.ok) {
        setMessage({ text: payload.error ?? dictionary.dashboard.unableToLoadCharacters, type: "error" });
      }
    } else {
      setCharacters([]);
    }

    setLoading(false);
  }, [dictionary]);

  useEffect(() => {
    load();
  }, [load]);

  async function disconnect() {
    setMessage(null);
    const res = await fetch("/api/auth/ggg/disconnect", { method: "POST" });
    const payload = await res.json();
    if (!res.ok) {
      setMessage({ text: payload.error ?? dictionary.dashboard.unableToDisconnect, type: "error" });
      return;
    }
    setMessage({ text: dictionary.dashboard.disconnectedMessage, type: "info" });
    await load();
  }

  async function signOut() {
    if (mockMode) {
      await fetch("/api/auth/mock", { method: "DELETE" });
      window.location.href = "/";
      return;
    }
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.href = "/";
  }

  return (
    <div className="grid gap-5">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="text-sm text-poe-muted">{email}</p>
            <div className="mt-2 flex items-center gap-3">
              <h2 className="text-2xl font-bold text-poe-text">{dictionary.dashboard.gggConnection}</h2>
              {connectionBadge}
            </div>
            {status?.account && (
              <dl className="mt-4 grid gap-1 text-sm text-poe-muted">
                <div className="flex gap-2">
                  <dt className="text-poe-rust">{dictionary.dashboard.account}</dt>
                  <dd className="text-poe-text">{status.account.name ?? dictionary.common.unknown}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="text-poe-rust">{dictionary.dashboard.gggId}</dt>
                  <dd className="font-mono text-xs text-poe-text">{status.account.id ?? dictionary.common.unknown}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="text-poe-rust">{dictionary.dashboard.scopes}</dt>
                  <dd className="text-poe-text">{status.account.scopes?.join(", ") || dictionary.common.unknown}</dd>
                </div>
              </dl>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button asChild variant="primary" size="sm">
              <a href="/api/auth/ggg/start">
                <Plug className="h-3.5 w-3.5" aria-hidden="true" />
                {dictionary.dashboard.connectGgg}
              </a>
            </Button>
            <Button variant="ghost" size="sm" onClick={disconnect}>
              <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
              {dictionary.dashboard.disconnect}
            </Button>
            <Button variant="ghost" size="sm" onClick={load} aria-label={dictionary.dashboard.refreshStatus}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              {dictionary.dashboard.refresh}
            </Button>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              {dictionary.common.signOut}
            </Button>
          </div>
        </div>
      </Card>

      {message && (
        <p
          role="alert"
          className={[
            "rounded border px-4 py-3 text-sm",
            message.type === "error"
              ? "border-poe-crimson-surface bg-poe-crimson-surface text-poe-crimson-bright"
              : "border-poe-gold-surface bg-poe-gold-surface text-poe-gold",
          ].join(" ")}
        >
          {message.text}
        </p>
      )}

      <Card>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold text-poe-text">{dictionary.dashboard.characters}</h2>
          {loading && <span className="text-xs text-poe-muted">{dictionary.common.loading}</span>}
        </div>

        {characters.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2">
            {characters.map((character, index) => (
              <div
                key={String(character.id ?? character.name ?? index)}
                className="rounded border border-poe-border bg-poe-overlay p-4 transition-colors hover:border-poe-gold/30"
              >
                <h3 className="font-semibold text-poe-text">
                  {String(character.name ?? dictionary.dashboard.unnamedCharacter)}
                </h3>
                <p className="mt-2 text-sm text-poe-muted">
                  {String(character.class ?? dictionary.dashboard.unknownClass)} - {dictionary.dashboard.level}{" "}
                  {String(character.level ?? "?")}
                </p>
                <p className="mt-1">
                  <Badge variant="default">{String(character.league ?? dictionary.dashboard.unknownLeague)}</Badge>
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm leading-6 text-poe-muted">
            {status?.connected ? dictionary.dashboard.noCharacters : dictionary.dashboard.connectToList}
          </p>
        )}
      </Card>

      <CompanionPanel dictionary={dictionary} />

      <McpClientsPanel dictionary={dictionary} appUrl={appUrl} />

      {manualModeEnabled && <ManualCharacterPanel dictionary={dictionary} />}
    </div>
  );
}
