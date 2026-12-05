import React from "react";
import type { SessionStatsSnapshot } from "../shared/types";
import { TuffPanel, TuffShell, TuffShellHeader } from "./Surface";

function fmtDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

export function SessionPanel({ session }: { session: SessionStatsSnapshot }) {
  return (
    <div style={{ display: "grid", gap: 14 }}>
      {/* CRONÔMETRO DE CAMPANHA E ATOS */}
      <TuffShell>
        <TuffShellHeader
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="13" r="8" />
              <path d="M12 9v4l2.5 2.5" />
              <path d="M9 2h6" />
              <path d="M12 2v3" />
            </svg>
          }
          title="Cronômetro de Campanha & Sessão"
          subtitle={session.currentAreaName ? `Zona atual: ${session.currentAreaName}` : "Aguardando entrada em área"}
          aside={
            <>
              <button
                type="button"
                className={`btn ${session.running ? "" : "primary"}`}
                onClick={() => void window.luminarch.toggleSessionTimer()}
              >
                {session.running ? (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="6" y="4" width="4" height="16" rx="1" />
                    <rect x="14" y="4" width="4" height="16" rx="1" />
                  </svg>
                ) : (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polygon points="5 3 19 12 5 21 5 3" />
                  </svg>
                )}
                <span>{session.running ? "Pausar" : "Retomar"}</span>
              </button>
              <button type="button" className="btn" onClick={() => void window.luminarch.resetSession()}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="1 4 1 10 7 10" />
                  <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                </svg>
                <span>Resetar</span>
              </button>
            </>
          }
        />
        <TuffPanel>
          <div className="status-grid">
            <div className="status-row">
              <div className="status-label">Tempo de Sessão</div>
              <div className="status-value mono" style={{ fontSize: 18, fontWeight: 700, color: "#ffffff" }}>
                {fmtDuration(session.totalElapsedSec)}
              </div>
            </div>
            <div className="status-row">
              <div className="status-label">Zona Atual</div>
              <div className="status-value">
                {session.currentAreaName ?? "Aguardando Client.txt"}{" "}
                <span className="mono muted">({fmtDuration(session.currentZoneSec)})</span>
              </div>
            </div>
            <div className="status-row">
              <div className="status-label">Mortes na Sessão</div>
              <div className="status-value mono">{session.totalDeaths}</div>
            </div>
            <div className="status-row">
              <div className="status-label">Mapa vs Hideout</div>
              <div className="status-value mono">
                {fmtDuration(session.timeInMapsSec)} / {fmtDuration(session.timeInHideoutSec)}
              </div>
            </div>
          </div>

          <div className="status-grid" style={{ marginTop: 10 }}>
            {session.actSplits.map((split) => (
              <div className="status-row" key={split.act}>
                <div className="row space-between">
                  <span className="status-label">Ato {split.act}</span>
                  {split.deaths > 0 && <span className="badge err">{split.deaths} morte(s)</span>}
                </div>
                <div className="status-value mono">{fmtDuration(split.durationSec)}</div>
              </div>
            ))}
          </div>
        </TuffPanel>
      </TuffShell>

      {/* TRACKER DE MAPAS (100% CLIENT.TXT) */}
      <TuffShell>
        <TuffShellHeader
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
              <line x1="9" y1="3" x2="9" y2="18" />
              <line x1="15" y1="6" x2="15" y2="21" />
            </svg>
          }
          title="Tracker de Mapas"
          subtitle="Leitura local via Client.txt"
          aside={<span className="badge ok">100% seguro · sem OCR</span>}
        />
        <TuffPanel>
          <div className="status-grid" style={{ marginBottom: 12 }}>
            <div className="status-row">
              <div className="status-label">Mapas Concluídos</div>
              <div className="status-value mono">{session.mapsCompleted}</div>
            </div>
            <div className="status-row">
              <div className="status-label">Ritmo / Média</div>
              <div className="status-value mono">
                {session.mapsPerHour != null ? `${session.mapsPerHour}/h` : "—"} ·{" "}
                {session.avgMapSec != null ? fmtDuration(session.avgMapSec) : "—"}
              </div>
            </div>
          </div>

          {session.recentMaps.length > 0 ? (
            <ul className="mod-list">
              {session.recentMaps.map((run) => (
                <li className="mod-item" key={run.id}>
                  <span>
                    <strong>{run.namePt}</strong>
                    {run.areaLevel ? ` (Nv ${run.areaLevel})` : ""}
                    {run.active ? " · Em andamento" : ""}
                    {run.reentries > 0 ? ` · ${run.reentries} reentrada(s)` : ""}
                  </span>
                  <span className="mod-meta">
                    {fmtDuration(run.durationSec)}
                    {run.deaths > 0 ? ` · ${run.deaths}💀` : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted" style={{ margin: 0, fontSize: 12 }}>
              Entre em um mapa de endgame (Nv 65+) no jogo. Reentradas pelo Hideout no mesmo mapa são agrupadas
              automaticamente sem duplicar a contagem.
            </p>
          )}
        </TuffPanel>
      </TuffShell>
    </div>
  );
}
