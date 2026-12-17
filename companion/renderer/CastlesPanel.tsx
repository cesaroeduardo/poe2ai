import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CASTLE_FACTIONS, CASTLES_LEAGUE, castleEdges, castleLabel, filterCastles,
  type CastleFilter, type CastleSnapshot, type CastleSort, type LeagueCastle
} from "../shared/castles";
import { CastleGuide } from "./CastleGuide";
import { EmptyState } from "./EmptyState";
import { TuffSearchField, TuffSelect } from "./FormControls";
import { RefreshActionButton } from "./RefreshActionButton";
import { StatusPill } from "./StatusPill";
import { TuffInset, TuffPanel, TuffShell, TuffShellHeader } from "./Surface";
import { SurfaceNotice } from "./SurfaceNotice";
import "./castles.css";

const integer = new Intl.NumberFormat("pt-BR");
const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });
const fullDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const noFaction = "Sem facção informada";
const factionName = (castle: LeagueCastle) => castle.faction ?? noFaction;

function CastleIcon({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3.5 21V6H7v4h3.5V6h3v4H17V6h3.5v15h-17ZM10 21v-5a2 2 0 0 1 4 0v5" />
  </svg>;
}

function Faction({ value }: { value: LeagueCastle["faction"] }) {
  return <StatusPill size="sm" className="castle-faction" data-faction={value ?? "unknown"}
    icon={<span className="castle-faction-dot" />}>{value ?? noFaction}</StatusPill>;
}

function LeagueMap({ castles, selected, visible, select }: {
  castles: LeagueCastle[]; selected: LeagueCastle | undefined; visible: Set<number>; select: (id: number) => void;
}) {
  const { points, edges, width, height } = useMemo(() => {
    const xs = castles.map(castle => castle.x);
    const ys = castles.map(castle => castle.y);
    const step = 30, pad = 26;
    const minX = Math.min(...xs), minY = Math.min(...ys);
    const map = new Map(castles.map(castle =>
      [castle.index, { x: (castle.x - minX) * step + pad, y: (castle.y - minY) * step + pad }]));
    return { points: map, edges: castleEdges(castles),
      width: (Math.max(...xs) - minX) * step + pad * 2,
      height: (Math.max(...ys) - minY) * step + pad * 2 };
  }, [castles]);
  const neighbors = new Set(selected?.adjacentIndices);
  return <svg viewBox={"0 0 " + width + " " + height} className="castle-map-svg" aria-hidden="true" focusable="false">
    {edges.map(([a, b]) => {
      const from = points.get(a)!, to = points.get(b)!;
      return <line key={a + ":" + b} x1={from.x} y1={from.y} x2={to.x} y2={to.y}
        data-active={a === selected?.index || b === selected?.index} />;
    })}
    {[...castles].sort((a, b) => Number(a.index === selected?.index) - Number(b.index === selected?.index)).map(castle => {
      const point = points.get(castle.index)!;
      const active = castle.index === selected?.index;
      const nearby = neighbors.has(castle.index);
      return <g transform={"translate(" + point.x + "," + point.y + ")"} className="castle-marker"
        data-faction={castle.faction ?? "unknown"} data-selected={active}
        data-dimmed={!active && !nearby && !visible.has(castle.index)}
        onClick={() => select(castle.index)} key={castle.index}>
        <title>{castleLabel(castle.index) + " · " + factionName(castle)}</title>
        <circle className="castle-marker-hit" r={15} />
        {(active || nearby) && <circle className="castle-marker-ring" r={active ? 13.5 : 10.5} />}
        <circle className="castle-marker-point" r={active ? 9.5 : nearby ? 7.5 : 6.5} />
        {(active || nearby) && <text x={0} y={active ? -18 : -14} textAnchor="middle">{"#" + castle.index}</text>}
      </g>;
    })}
  </svg>;
}

export function CastlesPanel() {
  const [view, setView] = useState<"map" | "guide">("map");
  const [data, setData] = useState<CastleSnapshot | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CastleFilter>("all");
  const [sort, setSort] = useState<CastleSort>("index");
  const [selectedId, setSelectedId] = useState<number>();
  const refresh = useCallback(async (force = false) => {
    setBusy(true);
    try {
      const result = await window.luminarch.getLeagueCastles(force);
      if (result.ok) {
        setData(result.data);
        setError(result.error ?? null);
      } else {
        setError(result.error);
      }
    } catch {
      setError("Não foi possível consultar o mapa público da liga.");
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  const byIndex = useMemo(() => new Map(data?.castles.map(castle => [castle.index, castle])), [data]);
  const results = useMemo(() => filterCastles(data?.castles ?? [], query, filter, sort), [data, filter, query, sort]);
  const visible = useMemo(() => new Set(results.map(castle => castle.index)), [results]);
  const selected = (selectedId === undefined ? undefined : byIndex.get(selectedId)) ?? results[0];
  const counts = useMemo(() => {
    const next = { Ezomyte: 0, Karui: 0, Maraketh: 0 };
    for (const castle of data?.castles ?? []) if (castle.faction) next[castle.faction]++;
    return next;
  }, [data]);
  const freshness = data?.updatedAt ? "Atualizado pela GGG em " + fullDate.format(new Date(data.updatedAt)) : data ? "Hora de publicação não informada" : undefined;

  return <div className="castles-workspace">
    <TuffShell>
      <TuffShellHeader icon={<CastleIcon size={20} />} title="Castelos" subtitle={CASTLES_LEAGUE + " · mapa público da liga"}
        aside={view === "map" && <RefreshActionButton className="btn castle-refresh" size={14} disabled={busy}
          aria-busy={busy} onClick={() => void refresh(true)}>{busy ? "Atualizando" : "Atualizar"}</RefreshActionButton>} />
      <TuffPanel className="castles-nav-panel">
        <nav className="castle-segments" aria-label="Áreas de castelos">
          <button className="btn" type="button" aria-pressed={view === "map"} onClick={() => setView("map")}>Mapa da liga</button>
          <button className="btn" type="button" aria-pressed={view === "guide"} onClick={() => setView("guide")}>Guia inicial</button>
        </nav>
        {view === "map" && freshness && <small className="muted" role="status">{freshness}</small>}
      </TuffPanel>
    </TuffShell>
    {view === "guide" ? <CastleGuide /> : <>
      {error && <SurfaceNotice live tone={data ? "warning" : "error"}>
        {data ? "Exibindo a última consulta disponível. " : ""}{error}
      </SurfaceNotice>}
      {!data && <TuffShell><TuffPanel>
        <EmptyState icon="area" title={busy ? "Buscando castelos" : "Mapa indisponível"}
          description={busy ? "Consultando a fonte pública da Grinding Gear Games." : "Você pode consultar o guia sem carregar o mapa."}
          action={busy ? undefined : { label: "Abrir guia inicial", onClick: () => setView("guide") }} />
      </TuffPanel></TuffShell>}
      {data && <div className="castles-grid">
        <TuffShell className="castles-map-panel">
          <TuffShellHeader title="Domínio territorial" subtitle={integer.format(data.castles.length) + " castelos no mapa oficial"} />
          <TuffPanel>
            <div className="castle-legend" aria-label="Filtre por facção">
              {CASTLE_FACTIONS.map(faction => <button key={faction} type="button" className="btn"
                data-faction={faction} aria-pressed={filter === faction}
                onClick={() => setFilter(filter === faction ? "all" : faction)}>
                <span className="castle-faction-dot" aria-hidden="true" />{faction}<b>{counts[faction]}</b>
              </button>)}
            </div>
            <div className="castle-map" aria-label="Visualização do mapa. Use a lista para selecionar com o teclado.">
              <LeagueMap castles={data.castles} selected={selected} visible={visible} select={setSelectedId} />
            </div>
            <p className="castle-caption muted">Selecione um castelo para ver as conexões publicadas. Confirme alcance e requisitos no jogo.</p>
          </TuffPanel>
        </TuffShell>
        <TuffShell className="castles-detail-panel">
          <TuffShellHeader title={selected ? castleLabel(selected.index) : "Detalhes do castelo"}
            subtitle={selected?.account ? "Ocupante: " + selected.account : undefined}
            badge={selected && <Faction value={selected.faction} />} />
          <TuffPanel>
            {selected ? <>
              <dl className="castle-details-stats">
                <div className="tuff-inset"><dt>Força relativa</dt><dd>{selected.relativeStrength === null ? "—" : percent.format(selected.relativeStrength)}</dd></div>
                <div className="tuff-inset"><dt>Comandantes</dt><dd>{selected.commanders === null ? "—" : integer.format(selected.commanders)}</dd></div>
              </dl>
              <p className="castle-caption muted">{selected.capturedAt ? "Capturado em " + fullDate.format(new Date(selected.capturedAt)) + ". " : ""}
                Força relativa não é chance de vitória; comandantes é a contagem publicada, não o tamanho da guarnição.</p>
              <div className="castle-neighbors">
                <h3>Castelos vizinhos</h3>
                {selected.adjacentIndices.length ? <ul>
                  {selected.adjacentIndices.map(index => {
                    const castle = byIndex.get(index);
                    return <li key={index}>{castle
                      ? <button className="btn castle-neighbor" data-faction={castle.faction ?? "unknown"} type="button" onClick={() => setSelectedId(index)}>
                          <span className="castle-faction-dot" aria-hidden="true" />{castleLabel(index)}
                          <span className="muted">{factionName(castle)}</span>
                        </button>
                      : <small className="muted">{castleLabel(index)} · sem dados</small>}</li>;
                  })}
                </ul> : <p className="muted">Nenhum vizinho nesse recorte.</p>}
              </div>
            </> : <EmptyState compact icon="area" title="Nenhum castelo selecionado" description="Ajuste os filtros para selecionar um castelo." />}
          </TuffPanel>
        </TuffShell>
        <TuffShell className="castles-list-panel">
          <TuffShellHeader title="Explorar castelos" subtitle={integer.format(results.length) + " de " + integer.format(data.castles.length) + " no filtro"} />
          <TuffPanel>
            <div className="castle-filters">
              <TuffSearchField placeholder="Número ou ocupante" aria-label="Buscar castelo" value={query}
                onChange={event => setQuery(event.target.value)} onClear={() => setQuery("")} />
              <TuffSelect aria-label="Filtrar por facção" value={filter} onChange={event => setFilter(event.target.value as CastleFilter)}>
                <option value="all">Todas as facções</option>
                {CASTLE_FACTIONS.map(faction => <option key={faction} value={faction}>{faction}</option>)}
                <option value="unknown">Sem facção informada</option>
              </TuffSelect>
              <TuffSelect aria-label="Ordenar castelos" value={sort} onChange={event => setSort(event.target.value as CastleSort)}>
                <option value="index">Por número</option>
                <option value="strength-asc">Menor força relativa</option>
                <option value="strength-desc">Maior força relativa</option>
                <option value="commanders">Mais comandantes</option>
              </TuffSelect>
            </div>
            {results.length ? <TuffInset className="castle-list-frame">
              <ul className="castle-list" aria-label="Castelos no filtro">
                {results.map(castle => <li key={castle.index}>
                  <button type="button" aria-pressed={castle.index === selected?.index}
                    className="castle-list-row" data-faction={castle.faction ?? "unknown"} onClick={() => setSelectedId(castle.index)}>
                    <span className="castle-faction-dot" aria-hidden="true" />
                    <strong>{castleLabel(castle.index)}</strong>
                    <span className="castle-list-account muted">{castle.account ?? "Ocupante não informado"}</span>
                    <span className="castle-list-faction">{factionName(castle)}</span>
                    <span className="castle-list-strength">{castle.relativeStrength === null ? "—" : percent.format(castle.relativeStrength)}</span>
                  </button>
                </li>)}
              </ul>
            </TuffInset> : <EmptyState icon="search" compact title="Nenhum castelo encontrado"
              action={{ label: "Limpar filtros", onClick: () => { setQuery(""); setFilter("all"); } }} />}
          </TuffPanel>
        </TuffShell>
      </div>}
    </>}
  </div>;
}
