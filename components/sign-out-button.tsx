"use client";

import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/transitions";

export function SignOutButton({
  label,
  mockMode,
}: {
  label: string;
  mockMode: boolean;
}) {
  async function handleSignOut() {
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
    <Tooltip content={label} side="bottom">
      <Button variant="ghost" size="sm" onClick={handleSignOut}>
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </Button>
    </Tooltip>
  );
}
