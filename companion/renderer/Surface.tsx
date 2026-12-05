import React from "react";

/**
 * Layered depth primitives adapted from TUFFUI Surface (https://tuffui.com/components/surface)
 * MIT License · Copyright (c) 2026 TUFFUI contributors
 */
export function TuffShell({
  children,
  className = ""
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <section className={`tuff-shell ${className}`.trim()}>{children}</section>;
}

export function TuffShellHeader({
  icon,
  title,
  titleAddon,
  subtitle,
  badge,
  aside
}: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  titleAddon?: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <div className="tuff-header">
      {icon && (
        <div className="tuff-icon-tile" aria-hidden="true">
          {icon}
        </div>
      )}
      <div className={`tuff-header-text ${!icon ? "no-icon" : ""}`}>
        <div className="tuff-title-row">
          <h2 className="tuff-title">{title}</h2>
          {titleAddon}
          {badge}
        </div>
        {subtitle && <p className="tuff-subtitle">{subtitle}</p>}
      </div>
      {aside && <div className="tuff-header-aside">{aside}</div>}
    </div>
  );
}

export function TuffPanel({
  children,
  className = ""
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`tuff-panel ${className}`.trim()}>{children}</div>;
}

export function TuffInset({
  children,
  className = ""
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`tuff-inset ${className}`.trim()}>{children}</div>;
}
