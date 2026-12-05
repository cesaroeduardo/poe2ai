"use client";

import { useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

/* ==========================================================================
   1. NumberPopIn (transitions.dev number-pop-in)
   ========================================================================== */
export function NumberPopIn({
  value,
  className = "",
  staggerMs = 32,
}: {
  value: string | number;
  className?: string;
  staggerMs?: number;
}) {
  const str = String(value);

  return (
    <span key={str} className={`t-digit-group ${className}`.trim()}>
      {Array.from(str).map((char, idx) => (
        <span
          key={`${idx}-${char}`}
          className="t-digit"
          style={{ animationDelay: `${idx * staggerMs}ms` }}
        >
          {char === " " ? "\u00A0" : char}
        </span>
      ))}
    </span>
  );
}

/* ==========================================================================
   3. Tooltip (transitions.dev tooltip reveal)
   ========================================================================== */
export function Tooltip({
  content,
  side = "top",
  className = "",
  children,
}: {
  content: string;
  side?: "top" | "bottom";
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className={`t-tooltip-wrap ${className}`.trim()}>
      {children}
      <span role="tooltip" data-side={side} className="t-tooltip">
        {content}
      </span>
    </span>
  );
}

/* ==========================================================================
   4. BannerStack (transitions.dev banner-stacking)
   ========================================================================== */
export type StackBanner = {
  id: string;
  text: string;
  type: "error" | "info" | "success";
};

export function BannerStack({
  banners,
  onDismiss,
  className = "",
}: {
  banners: StackBanner[];
  onDismiss?: (id: string) => void;
  className?: string;
}) {
  const [expanded, setExpanded] = useState(false);

  if (banners.length === 0) return null;

  // Show up to 3 stacked banners, newest first
  const visible = banners.slice(0, 3);
  const isStacked = visible.length > 1 && !expanded;

  return (
    <div
      className={`relative ${className}`.trim()}
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      onFocus={() => setExpanded(true)}
      onBlur={() => setExpanded(false)}
      style={{
        minHeight: isStacked ? `${52 + (visible.length - 1) * 10}px` : undefined,
      }}
    >
      <div className={isStacked ? "relative" : "flex flex-col gap-2"}>
        {visible.map((banner, index) => {
          const isError = banner.type === "error";
          const isSuccess = banner.type === "success";
          const Icon = isError ? AlertCircle : isSuccess ? CheckCircle2 : Info;

          const stackedStyle = isStacked
            ? {
                position: index === 0 ? ("relative" as const) : ("absolute" as const),
                top: 0,
                left: 0,
                right: 0,
                zIndex: visible.length - index,
                transform: `translateY(${index * 9}px) scale(${1 - index * 0.035})`,
                opacity: Math.max(0.45, 1 - index * 0.25),
                pointerEvents: index === 0 ? ("auto" as const) : ("none" as const),
              }
            : {
                position: "relative" as const,
                zIndex: visible.length - index,
                transform: "translateY(0) scale(1)",
                opacity: 1,
              };

          return (
            <div
              key={banner.id}
              role="alert"
              className={[
                "t-banner-item flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm shadow-poe-sm backdrop-blur-sm",
                isError
                  ? "border-poe-crimson/30 bg-poe-crimson-surface text-poe-crimson-bright"
                  : isSuccess
                    ? "border-poe-teal/30 bg-poe-teal-surface text-poe-teal"
                    : "border-white/10 bg-poe-gold-surface text-poe-gold",
              ].join(" ")}
              style={stackedStyle}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0 opacity-85" aria-hidden="true" />
                <span className="leading-5">{banner.text}</span>
              </div>

              {onDismiss && (
                <button
                  type="button"
                  onClick={() => onDismiss(banner.id)}
                  aria-label="Dismiss"
                  className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-current/70 transition-colors hover:bg-white/10 hover:text-current"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
