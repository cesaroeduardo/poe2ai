// Adapted from TUFFUI StatusPill (https://tuffui.com) · MIT License · Copyright (c) 2026 TUFFUI contributors
"use client";

import * as React from "react";
import { useId } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "bg-white/[0.07] text-zinc-400",
        gold: "bg-white/15 text-white",
        warning: "bg-amber-400/15 text-amber-300",
        danger: "bg-red-500/15 text-red-400",
        success: "bg-emerald-500/15 text-emerald-400",
        info: "bg-sky-400/15 text-sky-300",
        // shadcn compat aliases
        secondary: "bg-white/[0.07] text-zinc-400",
        destructive: "bg-red-500/15 text-red-400",
        outline: "bg-white/[0.07] text-zinc-300",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

const CIRCLE = <circle cx="8" cy="8" r="8" />;
const TRIANGLE = (
  <path d="M8 1.1c.55 0 1.03.29 1.3.76l6.03 10.72c.55.98-.16 2.2-1.3 2.2H1.97c-1.14 0-1.85-1.22-1.3-2.2L6.7 1.86c.27-.47.75-.76 1.3-.76Z" />
);

type GlyphKind = "check" | "x" | "warning" | "info" | "clock";

const GLYPHS: Record<GlyphKind, { shape: React.ReactNode; mark: React.ReactNode }> = {
  check: { shape: CIRCLE, mark: <path d="M4.9 8.3 7 10.3l4.1-4.5" /> },
  x: { shape: CIRCLE, mark: <path d="m5.6 5.6 4.8 4.8m0-4.8-4.8 4.8" /> },
  warning: {
    shape: TRIANGLE,
    mark: (
      <>
        <path d="M8 5.2v3" />
        <circle cx="8" cy="10.9" r="0.45" fill="black" />
      </>
    ),
  },
  info: {
    shape: CIRCLE,
    mark: (
      <>
        <circle cx="8" cy="4.9" r="0.45" fill="black" />
        <path d="M8 7.6v3.6" />
      </>
    ),
  },
  clock: { shape: CIRCLE, mark: <path d="M8 4.3v3.9l2.5 1.5" /> },
};

function StatusGlyph({ kind }: { kind: GlyphKind }) {
  const id = useId();
  const glyph = GLYPHS[kind];
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5 shrink-0">
      <mask id={id}>
        <rect width="16" height="16" fill="white" />
        <g fill="none" stroke="black" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          {glyph.mark}
        </g>
      </mask>
      <g fill="currentColor" mask={`url(#${id})`}>
        {glyph.shape}
      </g>
    </svg>
  );
}

const VARIANT_GLYPH: Partial<Record<NonNullable<BadgeProps["variant"]>, GlyphKind>> = {
  success: "check",
  danger: "x",
  destructive: "x",
  warning: "warning",
  info: "info",
  default: "clock",
  secondary: "clock",
};

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  showIcon?: boolean;
}

function Badge({ className, variant = "default", showIcon = true, children, ...props }: BadgeProps) {
  const glyphKind = showIcon && variant ? VARIANT_GLYPH[variant] : undefined;
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {glyphKind && <StatusGlyph kind={glyphKind} />}
      <bdi className="inline-flex items-center gap-1.5">{children}</bdi>
    </span>
  );
}

function Tag({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      dir="auto"
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-md bg-white/[0.06] px-1.5 font-mono text-[0.6875rem] text-zinc-400",
        className
      )}
      {...props}
    />
  );
}

export { Badge, Badge as StatusPill, Tag, badgeVariants };
