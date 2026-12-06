"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { playWebUiSound } from "@/lib/ui-sounds";

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const previousFocus = document.activeElement;
    const field = document.createElement("textarea");
    field.value = text;
    field.readOnly = true;
    field.style.cssText = "position:fixed;inset:0;opacity:0;pointer-events:none";
    document.body.append(field);
    field.select();

    try {
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      field.remove();
      if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
    }
  }
}

export function CopyTextButton({
  text, label, copiedLabel, copyFailedLabel, variant = "primary", onCopied,
}: {
  text: string;
  label: string;
  copiedLabel: string;
  copyFailedLabel: string;
  variant?: "primary" | "ghost";
  onCopied?: () => void;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function handleCopy() {
    const ok = await copyText(text);
    window.clearTimeout(timer.current);
    setStatus(ok ? "copied" : "failed");
    timer.current = window.setTimeout(() => setStatus("idle"), 2500);
    if (ok) {
      playWebUiSound("success");
      onCopied?.();
    }
  }

  return (
    <Button type="button" size="sm" variant={variant} onClick={handleCopy}>
      {status === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      <span aria-live="polite">
        {status === "copied" ? copiedLabel : status === "failed" ? copyFailedLabel : label}
      </span>
    </Button>
  );
}
