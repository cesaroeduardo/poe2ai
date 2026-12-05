"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, Plug, RefreshCw, Unplug, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Inset, Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { CompanionPanel } from "@/components/companion-panel";
import { McpClientsPanel } from "@/components/mcp-clients-panel";
import { CharacterPortraitBanner } from "@/components/CharacterPortraitBanner";
import { OnboardingChecklist } from "@/components/onboarding-checklist";
import {
  BannerStack,
  NumberPopIn,
  Tooltip,
  type StackBanner,
} from "@/components/ui/transitions";
import type { Dictionary, Locale } from "@/lib/i18n";

type Status = {
  connected: boolean;
  account?: {
    name: string | null;
    id: string | null;
    scopes: string[] | null;
    connectedAt: string | null;
  };
};

type Character = Record<string, unknown> & {
  _origin?: "ggg" | "manual";
};

export function DashboardClient({
  userId,
  email,
  appUrl,
  locale,
  dictionary,
}: {
  userId: string;
  email: string;
  appUrl: string;
  locale: Locale;
  dictionary: Dictionary;
}) {
  const [status, setStatus] = useState<Status | null>(null);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [hasCompanionDevice, setHasCompanionDevice] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [banners, setBanners] = useState<StackBanner[]>([]);
  const [loading, setLoading] = useState(true);

  async function copyUserId() {
    try {
      await navigator.clipboard.writeText(userId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Clipboard unavailable.
    }
  }

  const pushBanner = useCallback((text: string, type: StackBanner["type"]) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setBanners((prev) => [{ id, text, type }, ...prev].slice(0, 3));
  }, []);

  const dismissBanner = useCallback((id: string) => {
    setBanners((prev) => prev.filter((b) => b.id !== id));
  }, []);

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

    const [statusRes, manualRes, devicesRes] = await Promise.all([
      fetch("/api/auth/ggg/status"),
      fetch("/api/companion/characters").catch(() => null),
      fetch("/api/companion/devices").catch(() => null),
    ]);

    if (devicesRes?.ok) {
      const devicesPayload = await devicesRes.json().catch(() => null);
      const list = Array.isArray(devicesPayload?.devices) ? devicesPayload.devices : [];
      setHasCompanionDevice(
        list.some((d: { revokedAt?: string | null }) => !d?.revokedAt),
      );
    }

    const nextStatus: Status = await statusRes.json();
    setStatus(nextStatus);

    const gggChars: Character[] = [];
    if (nextStatus.connected) {
      const charRes = await fetch("/api/poe/characters");
      const payload = await charRes.json();
      if (Array.isArray(payload.characters)) {
        for (const c of payload.characters) {
          gggChars.push({ ...(c as Record<string, unknown>), _origin: "ggg" });
        }
      }
      if (!charRes.ok) {
        pushBanner(payload.error ?? dictionary.dashboard.unableToLoadCharacters, "error");
      }
    }

    const manualChars: Character[] = [];
    if (manualRes?.ok) {
      const manualPayload = await manualRes.json().catch(() => null);
      if (Array.isArray(manualPayload?.characters)) {
        for (const c of manualPayload.characters) {
          manualChars.push({ ...(c as Record<string, unknown>), _origin: "manual" });
        }
      }
    }

    const seen = new Set(
      gggChars.map((c) => `${String(c.name ?? "").toLowerCase()}::${String(c.league ?? "").toLowerCase()}`),
    );
    const merged: Character[] = [
      ...gggChars,
      ...manualChars.filter((c) => {
        const key = `${String(c.name ?? "").toLowerCase()}::${String(c.league ?? "").toLowerCase()}`;
        return !seen.has(key);
      }),
    ];

    setCharacters(merged);
    setLoading(false);
  }, [dictionary, pushBanner]);

  useEffect(() => {
    load();
  }, [load]);

  async function disconnect() {
    const res = await fetch("/api/auth/ggg/disconnect", { method: "POST" });
    const payload = await res.json();
    if (!res.ok) {
      pushBanner(payload.error ?? dictionary.dashboard.unableToDisconnect, "error");
      return;
    }
    pushBanner(dictionary.dashboard.disconnectedMessage, "info");
    await load();
  }

  return (
    <div className="grid gap-5">
      <OnboardingChecklist
        locale={locale}
        dictionary={dictionary}
        appUrl={appUrl}
        hasCompanionDevice={hasCompanionDevice}
        hasCharacter={characters.length > 0}
        gggConnected={Boolean(status?.connected)}
      />

      <Shell>
        <ShellHeader
          icon={Plug}
          title={dictionary.dashboard.gggConnection}
          badge={connectionBadge}
          subtitle={email}
          aside={
            <>
              {status?.connected ? (
                <Tooltip content={dictionary.dashboard.disconnect}>
                  <Button variant="ghost" size="sm" onClick={disconnect}>
                    <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
                    {dictionary.dashboard.disconnect}
                  </Button>
                </Tooltip>
              ) : (
                <Button asChild variant="primary" size="sm">
                  <a href="/api/auth/ggg/start">
                    <Plug className="h-3.5 w-3.5" aria-hidden="true" />
                    {dictionary.dashboard.connectGgg}
                  </a>
                </Button>
              )}
              <Tooltip content={dictionary.dashboard.refreshStatus}>
                <Button variant="ghost" size="sm" onClick={load} aria-label={dictionary.dashboard.refreshStatus}>
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
                  {dictionary.dashboard.refresh}
                </Button>
              </Tooltip>
            </>
          }
        />

        {status?.account && (
          <Panel className="p-3.5">
            <dl className="grid gap-2 sm:grid-cols-3">
              <Inset className="px-3.5 py-2.5">
                <dt className="text-[11px] font-medium uppercase tracking-poe-wider text-poe-rust">
                  {dictionary.dashboard.account}
                </dt>
                <dd className="mt-1 text-sm font-medium text-poe-text">
                  {status.account.name ?? dictionary.common.unknown}
                </dd>
              </Inset>
              <Inset className="px-3.5 py-2.5">
                <dt className="text-[11px] font-medium uppercase tracking-poe-wider text-poe-rust">
                  {dictionary.dashboard.gggId}
                </dt>
                <dd className="mt-1 truncate font-mono text-xs text-poe-text">
                  {status.account.id ?? dictionary.common.unknown}
                </dd>
              </Inset>
              <Inset className="px-3.5 py-2.5">
                <dt className="text-[11px] font-medium uppercase tracking-poe-wider text-poe-rust">
                  {dictionary.dashboard.scopes}
                </dt>
                <dd className="mt-1 text-xs text-poe-text">
                  {status.account.scopes?.join(", ") || dictionary.common.unknown}
                </dd>
              </Inset>
            </dl>
          </Panel>
        )}
      </Shell>

      <BannerStack banners={banners} onDismiss={dismissBanner} />

      <Shell>
        <ShellHeader
          icon={Users}
          title={dictionary.dashboard.characters}
          badge={
            !loading && characters.length > 0 ? (
              <Badge variant="default" showIcon={false}>
                <NumberPopIn value={characters.length} />
              </Badge>
            ) : undefined
          }
          aside={loading && <span className="text-xs text-poe-muted">{dictionary.common.loading}</span>}
        />

        <Panel className="p-3.5">
          {characters.length > 0 ? (
            <div className="grid gap-2.5 md:grid-cols-2">
              {characters.map((character, index) => {
                const isManual = character._origin === "manual";
                const charClass = character.class ? String(character.class) : null;
                const ascendancy = character.ascendancy ? String(character.ascendancy) : null;
                const mainSkill = character.mainSkill ? String(character.mainSkill) : null;
                return (
                  <Inset
                    key={`${character._origin ?? "char"}-${String(character.id ?? character.name ?? index)}`}
                    className="flex min-h-[96px] items-stretch overflow-hidden p-0 transition-colors hover:bg-foreground/[0.07]"
                  >
                    <CharacterPortraitBanner charClass={charClass} ascendancy={ascendancy} />
                    <div className="min-w-0 flex-1 py-3.5 pe-4 ps-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="truncate font-semibold text-poe-text">
                          {String(character.name ?? dictionary.dashboard.unnamedCharacter)}
                        </h3>
                        <Badge variant={isManual ? "gold" : "default"} showIcon={false}>
                          {isManual ? "Manual" : "GGG"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-sm text-poe-muted">
                        {charClass ?? dictionary.dashboard.unknownClass}
                        {ascendancy ? ` (${ascendancy})` : ""} - {dictionary.dashboard.level}{" "}
                        <NumberPopIn value={String(character.level ?? "?")} className="font-medium text-poe-text" />
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge variant="default" showIcon={false}>
                          {String(character.league ?? dictionary.dashboard.unknownLeague)}
                        </Badge>
                        {mainSkill && (
                          <Badge variant="default" showIcon={false}>
                            {mainSkill}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </Inset>
                );
              })}
            </div>
          ) : (
            <p className="px-1 py-1 text-sm leading-6 text-poe-muted">
              {status?.connected ? dictionary.dashboard.noCharacters : dictionary.dashboard.connectToList}
            </p>
          )}
        </Panel>
      </Shell>

      <CompanionPanel dictionary={dictionary} />

      <McpClientsPanel dictionary={dictionary} appUrl={appUrl} locale={locale} />

      <footer className="flex flex-wrap items-center justify-between gap-2 px-2 pt-2 text-xs text-poe-rust">
        <span>{email}</span>
        <Tooltip content={copiedId ? dictionary.dashboard.copied : "ID da conta"}>
          <button
            type="button"
            onClick={copyUserId}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] px-3 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-white/[0.08] hover:text-foreground"
          >
            <span>ID: {userId}</span>
            {copiedId ? (
              <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3 w-3 opacity-60" aria-hidden="true" />
            )}
          </button>
        </Tooltip>
      </footer>
    </div>
  );
}
