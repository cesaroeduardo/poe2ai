import React from "react";
import { TuffInset } from "./Surface";
import "./surface-notice.css";

export type NoticeTone = "info" | "success" | "warning" | "error";

type Props = {
  tone?: NoticeTone;
  compact?: boolean;
  live?: boolean;
  onDismiss?: () => void;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
};

export function SurfaceNotice({ tone = "info", compact, live, onDismiss, action, className, children }: Props) {
  return (
    <TuffInset className={["surface-notice", "surface-notice-" + tone, compact && "surface-notice-compact", className].filter(Boolean).join(" ")}>
      <span className="surface-notice-icon" aria-hidden="true">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          {tone === "warning" ? <><path d="M12 3 2 20h20L12 3Z"/><path d="M12 9v4m0 3h.01"/></> :
            <><circle cx="12" cy="12" r="9"/>
              {tone === "success" ? <path d="m8 12 2.5 2.5L16 9"/> : tone === "error" ? <path d="M12 8v5m0 3h.01"/> : <path d="M12 11v5m0-8h.01"/>}
            </>}
        </svg>
      </span>
      <div className="surface-notice-content" role={live ? tone === "error" ? "alert" : "status" : undefined}>{children}</div>
      {action}
      {onDismiss && (
        <button type="button" className="surface-notice-dismiss" aria-label="Fechar aviso" title="Fechar aviso" onClick={onDismiss}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
        </button>
      )}
    </TuffInset>
  );
}
