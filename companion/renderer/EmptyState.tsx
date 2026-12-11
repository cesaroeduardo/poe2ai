import React from "react";
import "./empty-state.css";

// Adapted from TUFFUI (https://tuffui.com/components/empty-state).
// MIT License · Copyright (c) 2026 TUFFUI contributors.
type Props = {
  title: React.ReactNode;
  description?: React.ReactNode;
  compact?: boolean;
  quiet?: boolean;
  icon?: "chart" | "search" | "inventory" | "area";
  action?: { label: string; onClick: () => void };
  className?: string;
};

export function EmptyState({ title, description, compact, quiet, icon = "inventory", action, className }: Props) {
  return <div className={["tuff-empty", compact && "tuff-empty-compact", quiet && "tuff-empty-quiet", className].filter(Boolean).join(" ")}>
    <span className="tuff-empty-icon" aria-hidden="true">
      <svg width={compact ? 16 : 20} height={compact ? 16 : 20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {icon === "chart" ? <path d="M4 4v16h16M8 16v-3m4 3V9m4 7v-5"/> :
          icon === "search" ? <><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 4 4"/></> :
          icon === "area" ? <><path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2"/></> :
          <><path d="M4 9h16v10H4zM6 5h12l2 4H4z"/><path d="M10 13h4"/></>}
      </svg>
    </span>
    <div className="tuff-empty-copy">
      <p className="tuff-empty-title">{title}</p>
      {description && <p className="tuff-empty-description">{description}</p>}
    </div>
    {action && <button type="button" className={compact ? "btn" : "btn primary"} onClick={action.onClick}>{action.label}</button>}
  </div>;
}
