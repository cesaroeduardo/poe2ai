import React from "react";
import type { SessionStatsSnapshot } from "../shared/types";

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
    <div style={{ display: "grid", gap: 16 }}>
      {/* CRONÔMETRO DE CAMPANHA E ATOS */}
      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Cronômetro de Campanha & Sessão</h2>
          <div className="row" style={{ gap: 6 }}>
            <button
              type="button"
              className={`btn ${session.running ? "" : "primary"}`}
              onClick={() => void window.luminarch.toggleSessionTimer()}
            >
              {session.running ? "Pausar" : "Retomar"}
            </button>
            <button type="button" className="btn" onClick={() => void window.luminarch.resetSession()}>
              Resetar
            </button>
          </div>
        </div>

        <div className="status-grid">
          <div className="status-row">
            <div className="status-label">Tempo de Sessão</div>
            <div className="status-value mono" style={{ fontSize: 18, fontWeight: 700, color: "var(--gold-bright)" }}>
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
      </section>

      {/* TRACKER DE MAPAS (100% CLIENT.TXT) */}
      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Tracker de Mapas (Client.txt)</h2>
          <span className="badge ok">100% seguro · sem OCR</span>
        </div>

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
      </section>
    </div>
  );
}
