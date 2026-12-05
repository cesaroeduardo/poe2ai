"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Download, KeyRound, Laptop, Monitor, ShieldOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IconTile, Inset, Panel, Shell, ShellHeader } from "@/components/ui/surface";
import {
  BannerStack,
  NumberPopIn,
  Tooltip,
  type StackBanner,
} from "@/components/ui/transitions";
import type { Dictionary } from "@/lib/i18n";

type CompanionDevice = {
  id: string;
  name: string | null;
  appVersion: string | null;
  createdAt: string;
  lastSeenAt: string | null;
  revokedAt: string | null;
};

type GeneratedCode = {
  code: string;
  expiresAt: string;
};

function formatDate(value: string | null, fallback: string) {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleString();
}

export function CompanionPanel({ dictionary }: { dictionary: Dictionary }) {
  const [devices, setDevices] = useState<CompanionDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [linkCode, setLinkCode] = useState<GeneratedCode | null>(null);
  const [copied, setCopied] = useState(false);
  const [banners, setBanners] = useState<StackBanner[]>([]);

  const pushBanner = useCallback((text: string, type: StackBanner["type"]) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setBanners((prev) => [{ id, text, type }, ...prev].slice(0, 3));
  }, []);

  const dismissBanner = useCallback((id: string) => {
    setBanners((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const loadDevices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/companion/devices");
      if (res.ok) {
        const payload = (await res.json()) as { devices?: CompanionDevice[] };
        setDevices(Array.isArray(payload.devices) ? payload.devices : []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDevices();
  }, [loadDevices]);

  async function generateCode() {
    setWorking(true);
    setCopied(false);
    try {
      const res = await fetch("/api/companion/link-codes", { method: "POST" });
      const payload = await res.json();
      if (!res.ok) {
        pushBanner(payload.error ?? dictionary.dashboard.unableToGenerateCode, "error");
        return;
      }
      setLinkCode({ code: payload.code, expiresAt: payload.expiresAt });
    } finally {
      setWorking(false);
    }
  }

  async function copyCode() {
    if (!linkCode) return;
    try {
      await navigator.clipboard.writeText(linkCode.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable; user can still select the code manually.
    }
  }

  async function revoke(deviceId: string) {
    const res = await fetch(`/api/companion/devices/${encodeURIComponent(deviceId)}/revoke`, {
      method: "POST"
    });
    const payload = await res.json();
    if (!res.ok) {
      pushBanner(payload.error ?? dictionary.dashboard.unableToRevokeDevice, "error");
      return;
    }
    pushBanner(dictionary.dashboard.deviceRevoked, "info");
    await loadDevices();
  }

  return (
    <Shell>
      <ShellHeader
        icon={Laptop}
        title={dictionary.dashboard.companionTitle}
        subtitle={dictionary.dashboard.companionSubtitle}
        aside={
          <>
            <Button asChild variant="ghost" size="sm">
              <a href="/api/companion/download">
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {dictionary.dashboard.downloadCompanion}
              </a>
            </Button>

            <Button variant="primary" size="sm" onClick={generateCode} disabled={working}>
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              {dictionary.dashboard.generateLinkCode}
            </Button>
          </>
        }
      />

      <Panel className="space-y-3.5 p-3.5">
        {linkCode && (
          <Inset className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3 sm:px-4">
            <div className="min-w-0">
              <p className="break-all font-mono text-xl font-bold tracking-widest text-poe-gold select-all sm:text-2xl">
                <NumberPopIn value={linkCode.code} staggerMs={38} />
              </p>
              <p className="mt-1 text-xs text-poe-muted">{dictionary.dashboard.codeExpires}</p>
            </div>
            <Tooltip content={copied ? dictionary.dashboard.copied : dictionary.dashboard.copyCode}>
              <Button variant="ghost" size="sm" onClick={copyCode}>
                {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                {copied ? dictionary.dashboard.copied : dictionary.dashboard.copyCode}
              </Button>
            </Tooltip>
          </Inset>
        )}

        <BannerStack banners={banners} onDismiss={dismissBanner} />

        <div>
          <div className="mb-2.5 flex items-center justify-between px-1">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-poe-wider text-poe-rust">
              {dictionary.dashboard.linkedDevices}
              {!loading && devices.length > 0 && (
                <Badge variant="default" showIcon={false}>
                  <NumberPopIn value={devices.length} />
                </Badge>
              )}
            </h3>
            {loading && <span className="text-xs text-poe-muted">{dictionary.common.loading}</span>}
          </div>

          {devices.length > 0 ? (
            <div className="grid gap-2">
              {devices.map((device) => {
                const isRevoked = Boolean(device.revokedAt);
                return (
                  <Inset
                    key={device.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <IconTile icon={Monitor} muted={isRevoked} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-semibold text-poe-text">
                            {device.name ?? "Luminarch Companion PC"}
                          </span>
                          <Badge variant={isRevoked ? "default" : "success"}>
                            {isRevoked ? dictionary.dashboard.revoked : dictionary.dashboard.active}
                          </Badge>
                          {device.appVersion && (
                            <span className="font-mono text-xs text-poe-muted">v{device.appVersion}</span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-poe-muted">
                          {dictionary.dashboard.lastSeen}:{" "}
                          {formatDate(device.lastSeenAt, dictionary.common.unknown)}
                        </p>
                      </div>
                    </div>

                    {!isRevoked && (
                      <Tooltip content={dictionary.dashboard.revoke}>
                        <Button variant="ghost" size="sm" onClick={() => revoke(device.id)}>
                          <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                          {dictionary.dashboard.revoke}
                        </Button>
                      </Tooltip>
                    )}
                  </Inset>
                );
              })}
            </div>
          ) : (
            <p className="px-1 text-sm text-poe-muted">{dictionary.dashboard.noDevices}</p>
          )}
        </div>
      </Panel>
    </Shell>
  );
}
