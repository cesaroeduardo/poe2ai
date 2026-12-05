// Adapted from TUFFUI Surface (https://tuffui.com) · MIT License · Copyright (c) 2026 TUFFUI contributors
import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type DivProps = React.ComponentProps<"div">;

/** Outer frame with thick 6px rounded gray shell. */
export function Shell({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      className={cn("w-full rounded-[1.375rem] bg-surface p-1.5", className)}
      {...props}
    />
  );
}

/** Main recessed content area inside a Shell. */
export function Panel({ className, ...props }: DivProps) {
  return <div className={cn("rounded-2xl bg-surface-inset", className)} {...props} />;
}

/** One level deeper: code, payloads, details inside a Panel. */
export function Inset({ className, ...props }: DivProps) {
  return <div className={cn("rounded-xl bg-white/[0.04]", className)} {...props} />;
}

export function IconTile({
  icon: IconComponent,
  muted = false,
  className,
  children,
  ...props
}: DivProps & { icon?: LucideIcon; muted?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.06]",
        muted ? "text-zinc-500" : "text-zinc-300",
        className
      )}
      {...props}
    >
      {IconComponent ? <IconComponent className="h-4 w-4" /> : children}
    </div>
  );
}

export type ShellHeaderProps = Omit<DivProps, "title"> & {
  icon?: LucideIcon;
  title: React.ReactNode;
  badge?: React.ReactNode;
  subtitle?: React.ReactNode;
  aside?: React.ReactNode;
  as?: "h2" | "h3" | "h4";
};

export function ShellHeader({
  icon,
  title,
  badge,
  subtitle,
  aside,
  as: Heading = "h3",
  className,
  ...props
}: ShellHeaderProps) {
  return (
    <div
      className={cn("flex flex-wrap items-center gap-2.5 px-2 pt-1.5 pb-3 sm:gap-3 sm:ps-1.5 sm:pe-3.5", className)}
      {...props}
    >
      {icon && <IconTile icon={icon} />}
      <div className={cn("min-w-0 flex-1", !icon && "ps-1 sm:ps-2")}>
        <div className="flex flex-wrap items-center gap-2">
          <Heading className="text-[0.9375rem] font-bold leading-snug tracking-tight text-white sm:truncate">
            {title}
          </Heading>
          {badge}
        </div>
        {subtitle && (
          <p className="text-[0.8125rem] leading-snug text-muted-foreground sm:truncate">{subtitle}</p>
        )}
      </div>
      {aside && <div className="flex shrink-0 flex-wrap items-center gap-2">{aside}</div>}
    </div>
  );
}
