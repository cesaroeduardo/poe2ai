// Chart Card and Stat Grid adapted from TUFFUI (https://tuffui.com), MIT License.
// Copyright (c) 2026 TUFFUI contributors. Native SVG + the Companion's Surface primitives.
import React, { useState } from "react";
import { homeSessionData, resolveHomeChartsView } from "../shared/home-session-data";
import type { HomeChartsMode, SessionStatsSnapshot } from "../shared/types";
import { EmptyState } from "./EmptyState";
import { TuffPanel, TuffShell, TuffShellHeader } from "./Surface";
import "./home-session.css";

function duration(value: number) {
  const sec = Math.max(0, Math.round(value));
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor(sec / 60) % 60;
  return hours
    ? `${hours}h ${String(minutes).padStart(2, "0")}min`
    : `${minutes}:${String(sec % 60).padStart(2, "0")}`;
}

function chartIcon(type: "bar" | "line" | "donut") {
  return <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    {type === "line" ? <path d="M3 3v18h18M6 15l4-5 4 3 6-7"/> :
      type === "donut" ? <><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M12 3.5v5"/></> :
      <path d="M3 3v18h18M8 17v-5m5 5V7m5 10v-8"/>}
  </svg>;
}

function ChartCard({ type = "bar", title, subtitle, children }: {
  type?: "bar" | "line" | "donut";
  title: string; subtitle: string; children: React.ReactNode;
}) {
  return <TuffShell className="home-chart-card">
    <TuffShellHeader icon={chartIcon(type)} title={title} subtitle={subtitle}/>
    <TuffPanel className="home-chart-panel">{children}</TuffPanel>
  </TuffShell>;
}

type PlotPoint = { id: string; label: string; title: string; detail: string; seconds: number };

function DurationPlot({ points, type = "bar", metric = "time" }: { points: PlotPoint[]; type?: "bar" | "line"; metric?: "time" | "count" }) {
  const isCount = metric === "count";
  const format = (value: number) => isCount ? String(value) + (value === 1 ? " morte" : " mortes") : duration(value);
  const [focused, setFocused] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const line = type === "line";
  const width = line ? 360 : 260;
  const left = 35;
  const right = width - 12;
  const baseline = 123;
  const unit = isCount ? 1 : 60;
  const step = Math.max(unit, Math.ceil(Math.max(...points.map(p => p.seconds)) / (4 * unit)) * unit);
  const top = step * 4;
  const y = (value: number) => baseline - value / top * 108;
  const band = (right - left) / points.length;
  const x = (i: number) => line && points.length > 1 ? left + 6 + (right - left - 12) * i / (points.length - 1) : left + band * (i + 0.5);
  const coordinates = points.map((p, i) => [x(i), y(p.seconds)].join(",")).join(" ");
  const labelStep = Math.ceil(points.length / 6);
  const current = points.find(p => p.id === (hovered ?? focused));

  return <>
    <svg className="home-duration-plot" viewBox={`0 0 ${width} 155`} aria-label={line ? "Duração dos mapas recentes" : isCount ? "Mortes por ato" : "Duração por ato"}>
      {[4, 3, 2, 1, 0].map(tick => <g key={tick} aria-hidden="true">
        <line className="home-plot-gridline" x1={left} x2={right} y1={y(tick * step)} y2={y(tick * step)}/>
        <text className="home-plot-axis" x={left - 6} y={y(tick * step) + 3} textAnchor="end">{isCount ? tick * step : String(tick * step / 60) + "m"}</text>
      </g>)}
      {line && points.length > 1 && <polyline aria-hidden="true" className="home-plot-line" points={coordinates}/>}
      {points.map((point, index) => {
        const active = current?.id === point.id;
        return <g key={point.id} tabIndex={0} role="img"
          aria-label={`${point.title}, ${format(point.seconds)}. ${point.detail}`}
          onFocus={() => setFocused(point.id)} onBlur={() => setFocused(null)}
          onPointerEnter={() => setHovered(point.id)} onPointerLeave={() => setHovered(null)}
          className={`home-plot-mark${active ? " active" : ""}`}>
          <title>{point.title} · {format(point.seconds)} · {point.detail}</title>
          {line ? <>
            <circle cx={x(index)} cy={y(point.seconds)} r="10" fill="transparent"/>
            <circle className="home-plot-dot" cx={x(index)} cy={y(point.seconds)} r={active ? 4.5 : 3}/>
          </> : <rect className="home-plot-bar" x={x(index) - Math.min(14, band / 4)} y={y(point.seconds)}
              width={Math.min(28, band / 2)} height={Math.max(1, baseline - y(point.seconds))} rx="4"/>}
          {(!line || index % labelStep === 0) && <text aria-hidden="true" className="home-plot-axis"
            x={x(index)} y={143} textAnchor="middle">{point.label}</text>}
        </g>;
      })}
    </svg>
    <div className="home-plot-detail">
      {current ? <><strong>{current.title} · {format(current.seconds)}</strong><span>{current.detail}</span></>
        : <span>{line ? "Selecione um mapa para ver os detalhes." : "Selecione um ato para ver tempo e mortes."}</span>}
    </div>
  </>;
}

function TimeDonut({ split, total }: { split: ReturnType<typeof homeSessionData>["split"]; total: number }) {
  const firstPercent = 100 * split[0].seconds / total;
  return <div className="home-donut">
    <div className="home-donut-visual">
      <svg viewBox="0 0 130 130" role="img" aria-label={split.map(item => item.label + ": " + duration(item.seconds)).join("; ")}>
        <circle cx="65" cy="65" r="51" fill="none" stroke="var(--border)" strokeWidth="11"/>
        {split.map((item, i) => item.seconds > 0 && <circle key={item.id} cx="65" cy="65" r="51"
          fill="none" stroke={item.color} strokeWidth="11" pathLength="100" transform="rotate(-90 65 65)"
          strokeDasharray={[100 * item.seconds / total, 100 - 100 * item.seconds / total].join(" ")}
          strokeDashoffset={i === 0 ? 0 : -firstPercent}><title>{item.label} · {duration(item.seconds)}</title></circle>)}
      </svg>
      <div className="home-donut-total"><strong className="mono">{duration(total)}</strong><small>Somado</small></div>
    </div>
    <ul className="home-donut-legend">
      {split.map(item => <li key={item.id}>
        <span><i aria-hidden="true" style={{ backgroundColor: item.color }}/>{item.label}</span>
        <strong className="mono">{duration(item.seconds)}</strong>
      </li>)}
    </ul>
  </div>;
}

export function HomeSessionOverview({ session, mode }: { session: SessionStatsSnapshot; mode?: HomeChartsMode }) {
  const view = resolveHomeChartsView(session.hasVisitedEndgame, mode);
  const endgame = view === "endgame";
  const { maps, acts, split, splitTotal, recentAverage } = homeSessionData(session);
  const campaignSeconds = acts.reduce((sum, act) => sum + act.durationSec, 0);
  const campaignDeaths = acts.reduce((sum, act) => sum + act.deaths, 0);
  const byAct = (metric: "durationSec" | "deaths") => acts.map(act => ({
    id: String(act.act), label: `Ato ${act.act}`, title: `Ato ${act.act}`,
    seconds: act[metric], detail: metric === "deaths" ? `Tempo no ato: ${duration(act.durationSec)}` : `${act.deaths} mortes`
  }));
  return <section className="home-session-overview" aria-label="Indicadores da sessão">
    <dl className="home-session-kpis">
      {endgame ? <>
        <div><dt>Tempo em mapas</dt><dd>{duration(session.timeInMapsSec)}</dd></div>
        <div><dt>Mapas recentes registrados</dt><dd>{maps.length}</dd></div>
        <div><dt>Duração média recente</dt><dd>{recentAverage !== null ? duration(recentAverage) : "—"}</dd></div>
      </> : <>
        <div><dt>Tempo na campanha</dt><dd>{acts.length ? duration(campaignSeconds) : "—"}</dd></div>
        <div><dt>Atos com atividade registrada</dt><dd>{acts.length}</dd></div>
        <div><dt>Mortes na campanha</dt><dd>{acts.length ? campaignDeaths : "—"}</dd></div>
      </>}
    </dl>
    <div className="home-chart-grid" key={view}>
      {endgame ? <>
        <ChartCard type="line" title="Ritmo dos mapas" subtitle="Duração dos últimos mapas registrados">
          {maps.length ? <DurationPlot type="line" points={maps.map((run, i) => ({
            id: run.id, label: String(i + 1), title: run.namePt, seconds: run.durationSec,
            detail: [run.areaLevel !== null ? "Nível " + run.areaLevel : null, run.deaths + " mortes", run.reentries + " reentradas"].filter(Boolean).join(" · ")
          }))}/> : <EmptyState icon="chart" title={session.inMap ? "Mapa em andamento" : "Nenhum mapa registrado"}
            description="A duração entra no gráfico quando você sai do mapa."/>}
        </ChartCard>
        <ChartCard type="donut" title="Onde foi o tempo" subtitle="Mapas e áreas de apoio do endgame">
          {splitTotal > 0 && session.timeInMapsSec > 0 ? <TimeDonut split={split} total={splitTotal}/> :
            <EmptyState icon="chart" title="Sem tempo de mapa" description="O gráfico aparece assim que houver tempo de mapa registrado."/>}
        </ChartCard>
      </> : <>
        <ChartCard title="Tempo por ato" subtitle="Tempo em cada ato na sessão atual">
          {acts.length ? <DurationPlot points={byAct("durationSec")}/> :
            <EmptyState icon="chart" title="Sem tempo por ato" description="Entre em uma área da campanha para começar a medir."/>}
        </ChartCard>
        <ChartCard title="Mortes por ato" subtitle="Mortes registradas na campanha">
          {acts.length ? <DurationPlot metric="count" points={byAct("deaths")}/> :
            <EmptyState icon="chart" title="Sem atividade na campanha" description="As mortes aparecem nos atos em que foram registradas."/>}
        </ChartCard>
      </>}
    </div>
  </section>;
}
