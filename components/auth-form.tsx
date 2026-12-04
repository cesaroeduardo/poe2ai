"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Dictionary } from "@/lib/i18n";

export function AuthForm({ dictionary, nextPath = "/dashboard" }: { dictionary: Dictionary; nextPath?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);

    try {
      const supabase = createClient();
      const result =
        mode === "sign-in"
          ? await supabase.auth.signInWithPassword({ email, password })
          : await supabase.auth.signUp({
              email,
              password,
              options: {
                emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`
              }
            });

      if (result.error) {
        setError(result.error.message);
        return;
      }

      if (mode === "sign-up" && !result.data.session) {
        setInfo(dictionary.auth.confirmEmail);
        return;
      }

      router.replace(nextPath);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  async function sendMagicLink() {
    if (!email.trim()) {
      setError(`${dictionary.auth.email} is required.`);
      return;
    }
    setLoading(true);
    setError(null);
    setInfo(null);

    try {
      const supabase = createClient();
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`
        }
      });

      if (otpError) {
        setError(otpError.message);
        return;
      }
      setInfo(dictionary.auth.magicLinkSent);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to send magic link.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="email" className="text-sm font-medium text-poe-text">
          {dictionary.auth.email} <span className="text-poe-crimson-bright" aria-hidden="true">*</span>
        </label>
        <Input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="password" className="text-sm font-medium text-poe-text">
          {dictionary.auth.password} <span className="text-poe-crimson-bright" aria-hidden="true">*</span>
        </label>
        <Input
          id="password"
          type="password"
          required
          minLength={6}
          autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>

      {error && (
        <p className="rounded border border-poe-crimson-surface bg-poe-crimson-surface px-3 py-2 text-sm text-poe-crimson-bright" role="alert">
          {error}
        </p>
      )}
      {info && (
        <p className="rounded border border-poe-gold-surface bg-poe-gold-surface px-3 py-2 text-sm text-poe-gold">
          {info}
        </p>
      )}

      <div className="space-y-2 pt-1">
        <Button type="submit" loading={loading} loadingLabel={dictionary.common.working} className="w-full">
          {mode === "sign-in" ? dictionary.common.signIn : dictionary.auth.createAccount}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="w-full"
          disabled={loading}
          onClick={() => void sendMagicLink()}
        >
          {dictionary.auth.magicLink}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="w-full"
          onClick={() => { setMode(mode === "sign-in" ? "sign-up" : "sign-in"); setError(null); setInfo(null); }}
        >
          {mode === "sign-in" ? dictionary.auth.createNewAccount : dictionary.auth.alreadyHaveAccount}
        </Button>
      </div>
    </form>
  );
}
