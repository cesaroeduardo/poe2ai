import React, { useRef } from "react";

const TURN_MS = 520;

export function RefreshActionButton({
  onClick, size = 16, children, type = "button", ...props
}: React.ComponentPropsWithoutRef<"button"> & { size?: number }) {
  const iconRef = useRef<SVGSVGElement>(null);
  const rotation = useRef<Animation | null>(null);

  return (
    <button {...props} type={type} onClick={(event) => {
      const icon = iconRef.current;
      if (icon && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const previous = rotation.current;
        if (previous?.playState === "running" && previous.effect) {
          const effect = previous.effect;
          effect.updateTiming({ iterations: (effect.getTiming().iterations ?? 1) + 1 });
        } else {
          rotation.current = icon.animate([
            { transform: "rotate(0deg)" },
            { transform: "rotate(360deg)" }
          ], { duration: TURN_MS, easing: "linear" });
        }
      }
      onClick?.(event);
    }}>
      <svg ref={iconRef} width={size} height={size} viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"
        aria-hidden="true" style={{ flexShrink: 0, transformOrigin: "center" }}>
        <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5" />
        <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16M16 16h5v5" />
      </svg>
      {children}
    </button>
  );
}
