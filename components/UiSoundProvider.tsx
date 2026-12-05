"use client";

import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { isWebSoundsEnabled, playWebUiSound, setWebSoundsEnabled } from "@/lib/ui-sounds";
import { Tooltip } from "@/components/ui/transitions";

export function UiSoundProvider() {
  useEffect(() => {
    function onClick(e: MouseEvent) {
      const target = e.target as HTMLElement | null;
      const el = target?.closest("button, a[href], [role='option']");
      if (!el) return;
      if (el.hasAttribute("disabled") || el.getAttribute("data-sound") === "none") return;
      playWebUiSound("click");
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}

export function SoundToggle() {
  const [on, setOn] = useState(true);

  useEffect(() => {
    setOn(isWebSoundsEnabled());
  }, []);

  function toggle() {
    const next = !on;
    setOn(next);
    setWebSoundsEnabled(next);
    if (next) playWebUiSound("toggleOn", true);
  }

  const tooltipLabel = on ? "Silenciar sons da interface" : "Ativar sons da interface";

  return (
    <Tooltip content={tooltipLabel} side="bottom">
      <button
        type="button"
        data-sound="none"
        onClick={toggle}
        aria-label={on ? "Silenciar sons" : "Ativar sons"}
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[image:var(--button-secondary)] text-foreground transition-[background-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none hover:bg-[image:var(--button-secondary-hover)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
      >
        <span className="relative inline-flex h-3.5 w-3.5 items-center justify-center" aria-hidden="true">
          <Volume2
            className={`absolute inset-0 h-3.5 w-3.5 transition-all duration-200 ease-out ${
              on ? "scale-100 opacity-100 blur-0" : "scale-50 opacity-0 blur-[3px]"
            }`}
          />
          <VolumeX
            className={`absolute inset-0 h-3.5 w-3.5 text-zinc-500 transition-all duration-200 ease-out ${
              on ? "scale-50 opacity-0 blur-[3px]" : "scale-100 opacity-100 blur-0"
            }`}
          />
        </span>
      </button>
    </Tooltip>
  );
}
