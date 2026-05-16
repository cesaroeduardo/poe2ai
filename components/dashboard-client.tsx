"use client";

import { useEffect, useMemo, useState } from "react";
import { LogOut, Plug, RefreshCw, Unplug } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Status = {
  connected: boolean;
  account?: {
    name: string | null;
    id: string | null;
    scopes: string[] | null;
    connectedAt: string | null;
  };
};

export function DashboardClient({ email }: { email: string }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [characters, setCharacters] = useState<unknown[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const statusText = useMemo(() => {
    if (!status) return "Checking...";
    return status.connected ? "Connected" : "Disconnected";
  }, [status]);

  async function load() {
    setLoading(true);
    setMessage(null);
    const statusResponse = await fetch("/api/auth/ggg/status");
    const nextStatus = await statusResponse.json();
    setStatus(nextStatus);

    if (nextStatus.connected) {
      const charactersResponse = await fetch("/api/poe/characters");
      const payload = await charactersResponse.json();
      setCharacters(Array.isArray(payload.characters) ? payload.characters : []);
      if (!charactersResponse.ok) {
        setMessage(payload.error ?? "Unable to load characters.");
      }
    } else {
      setCharacters([]);
    }

    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function disconnect() {
    setMessage(null);
    const response = await fetch("/api/auth/ggg/disconnect", { method: "POST" });
    const payload = await response.json();
    if (!response.ok) {
      setMessage(payload.error ?? "Unable to disconnect.");
      return;
    }
    setMessage("GGG account disconnected.");
    await load();
  }

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.href = "/";
  }

  return (
    <div className="grid gap-5">
      <section className="rounded-lg border border-stone-800 bg-stone-950 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-stone-400">{email}</p>
            <h2 className="mt-2 text-2xl font-bold text-stone-50">GGG connection</h2>
            <p className="mt-2 text-sm leading-6 text-stone-400">
              Status: <span className={status?.connected ? "text-emerald-300" : "text-amber-300"}>{statusText}</span>
            </p>
            {status?.account ? (
              <div className="mt-4 grid gap-1 text-sm text-stone-300">
                <span>Account: {status.account.name ?? "Unknown"}</span>
                <span>GGG ID: {status.account.id ?? "Unknown"}</span>
                <span>Scopes: {status.account.scopes?.join(", ") || "Unknown"}</span>
              </div>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="/api/auth/ggg/start"
              className="inline-flex items-center gap-2 rounded-md bg-amber-400 px-4 py-2 text-sm font-bold text-ink transition hover:bg-amber-300"
            >
              <Plug className="h-4 w-4" />
              Connect GGG Account
            </a>
            <button
              type="button"
              onClick={disconnect}
              className="inline-flex items-center gap-2 rounded-md border border-stone-700 px-4 py-2 text-sm font-semibold text-stone-100 transition hover:border-stone-500"
            >
              <Unplug className="h-4 w-4" />
              Disconnect
            </button>
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-2 rounded-md border border-stone-700 px-3 py-2 text-sm font-semibold text-stone-100 transition hover:border-stone-500"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-2 rounded-md border border-stone-700 px-3 py-2 text-sm font-semibold text-stone-100 transition hover:border-stone-500"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      </section>

      {message ? <p className="rounded-md border border-amber-900 bg-amber-950/60 p-3 text-sm text-amber-100">{message}</p> : null}

      <section className="rounded-lg border border-stone-800 bg-stone-950 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-stone-50">Characters</h2>
          {loading ? <span className="text-sm text-stone-500">Loading...</span> : null}
        </div>
        {characters.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {characters.map((character, index) => {
              const record = character as Record<string, unknown>;
              return (
                <div key={String(record.id ?? record.name ?? index)} className="rounded-md border border-stone-800 bg-stone-900 p-4">
                  <h3 className="font-semibold text-stone-50">{String(record.name ?? "Unnamed character")}</h3>
                  <p className="mt-2 text-sm text-stone-400">
                    {String(record.class ?? "Unknown class")} · Level {String(record.level ?? "?")}
                  </p>
                  <p className="mt-1 text-xs text-stone-500">{String(record.league ?? "Unknown league")}</p>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm leading-6 text-stone-400">
            {status?.connected ? "No characters returned by the GGG API yet." : "Connect your GGG account to list characters."}
          </p>
        )}
      </section>
    </div>
  );
}
