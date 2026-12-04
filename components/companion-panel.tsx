"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Download, KeyRound, Laptop, ShieldOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
  const [feedback, setFeedback] = useState<{ text: string; type: "error" | "info" } | null>(null);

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
    setFeedback(null);
    setCopied(false);
    try {
      const res = await fetch("/api/companion/link-codes", { method: "POST" });
      const payload = await res.json();
      if (!res.ok) {
        setFeedback({
          text: payload.error ?? dictionary.dashboard.unableToGenerateCode,
          type: "error"
        });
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
    setFeedback(null);
    const res = await fetch(`/api/companion/devices/${encodeURIComponent(deviceId)}/revoke`, {
      method: "POST"
    });
    const payload = await res.json();
    if (!res.ok) {
      setFeedback({
        text: payload.error ?? dictionary.dashboard.unableToRevokeDevice,
        type: "error"
      });
      return;
    }
    setFeedback({ text: dictionary.dashboard.deviceRevoked, type: "info" });
    await loadDevices();
  }

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Laptop className="h-5 w-5 text-poe-gold" aria-hidden="true" />
            <h2 className="text-xl font-bold text-poe-text">{dictionary.dashboard.companionTitle}</h2>
          </div>
          <p className="mt-1 text-sm text-poe-muted">{dictionary.dashboard.companionSubtitle}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="ghost" size="sm">
            <a
              href={
                process.env.NEXT_PUBLIC_COMPANION_DOWNLOAD_URL ||
                "https://github.com/cesaroeduardo/poe2ai/releases/latest"
              }
              target="_blank"
              rel="noreferrer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {dictionary.dashboard.downloadCompanion}
            </a>
          </Button>

          <Button variant="primary" size="sm" onClick={generateCode} disabled={working}>
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            {dictionary.dashboard.generateLinkCode}
          </Button>
        </div>
      </div>

      {linkCode && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded border border-poe-gold/40 bg-poe-overlay px-4 py-3">
          <div>
            <p className="font-mono text-2xl font-bold tracking-widest text-poe-gold select-all">
              {linkCode.code}
            </p>
            <p className="mt-1 text-xs text-poe-muted">{dictionary.dashboard.codeExpires}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={copyCode}>
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            {copied ? dictionary.dashboard.copied : dictionary.dashboard.copyCode}
          </Button>
        </div>
      )}

      {feedback && (
        <p
          role="alert"
          className={[
            "mt-4 rounded border px-4 py-2.5 text-sm",
            feedback.type === "error"
              ? "border-poe-crimson-surface bg-poe-crimson-surface text-poe-crimson-bright"
              : "border-poe-gold-surface bg-poe-gold-surface text-poe-gold"
          ].join(" ")}
        >
          {feedback.text}
        </p>
      )}

      <div className="mt-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-poe-wider text-poe-rust">
            {dictionary.dashboard.linkedDevices}
          </h3>
          {loading && <span className="text-xs text-poe-muted">{dictionary.common.loading}</span>}
        </div>

        {devices.length > 0 ? (
          <div className="grid gap-2.5">
            {devices.map((device) => {
              const isRevoked = Boolean(device.revokedAt);
              return (
                <div
                  key={device.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded border border-poe-border bg-poe-overlay px-4 py-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-poe-text">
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

                  {!isRevoked && (
                    <Button variant="ghost" size="sm" onClick={() => revoke(device.id)}>
                      <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                      {dictionary.dashboard.revoke}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-poe-muted">{dictionary.dashboard.noDevices}</p>
        )}
      </div>
    </Card>
  );
}
