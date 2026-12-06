// Adapted from TUFFUI (https://tuffui.com/components/status-pill).
// MIT License · Copyright (c) 2026 TUFFUI contributors.
import React from "react";

export type StatusTone = "neutral" | "brand" | "positive" | "negative" | "warning";

type StatusPillProps = React.ComponentProps<"span"> & {
  tone?: StatusTone;
  size?: "sm" | "md";
  icon?: React.ReactNode;
};

export function StatusPill({ tone = "neutral", size = "md", icon, className, children, ...props }: StatusPillProps) {
  return (
    <span className={`tuff-status-pill ${className ?? ""}`.trim()} data-tone={tone} data-size={size} {...props}>
      {icon && <span className="tuff-status-icon" aria-hidden="true">{icon}</span>}
      <bdi>{children}</bdi>
    </span>
  );
}
