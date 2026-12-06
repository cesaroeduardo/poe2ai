import React, { useState } from "react";
import type { EconomyCurrency, EconomySnapshot } from "../shared/types";
import { resolveCurrencyVisual } from "./CurrencyIcon";
import "./league-economy.css";

const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const decimal = new Intl.NumberFormat("pt-BR", { maximumSignificantDigits: 3 });
const exact = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 10 });
const percent = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1, signDisplay: "exceptZero" });

function CoinArt({ coin, label = false }: { coin: EconomyCurrency; label?: boolean }) {
  const fallback = resolveCurrencyVisual(coin.name);
  const [failed, setFailed] = useState<string[]>([]);
  const candidate = [coin.iconUrl, fallback.iconUrl].find((url) => url && !failed.includes(url));
  if (candidate) {
    return <img src={candidate} alt={label ? coin.name : ""} title={label ? coin.name : undefined}
      loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed((previous) => [...previous, candidate])} />;
  }
  return label ? <span className="league-coin-label">{fallback.shortLabel}</span> :
    <span className="league-coin-placeholder" aria-hidden="true">◇</span>;
}

function Quote({ amount, coin }: { amount: number; coin: EconomyCurrency }) {
  return <span className="league-quote" title={exact.format(amount) + " " + coin.name}>
    {amount >= 1000 ? compact.format(amount) : decimal.format(amount)}
    <CoinArt coin={coin} label />
  </span>;
}

function Swap({ amount, coin, item }: { amount: number; coin: EconomyCurrency; item: EconomyCurrency }) {
  return <span className="league-swap">
    <Quote amount={amount} coin={coin} />
    <svg className="league-swap-icon" viewBox="0 0 16 16" width="13" height="13" fill="none"
      stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-label="por">
      <path d="M2 5h11m-3-3 3 3-3 3m4 3H3m3-3-3 3 3 3" />
    </svg>
    <Quote amount={1} coin={item} />
  </span>;
}

function Sparkline({ samples }: { samples: Array<number | null> }) {
  const values = samples.filter((v): v is number => v !== null);
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const segments: Array<Array<[number, number]>> = [[]];
  samples.forEach((v, i) => {
    const tail = segments[segments.length - 1];
    if (v === null) {
      if (tail.length) segments.push([]);
      return;
    }
    tail.push([2 + (i * 60) / (samples.length - 1), max === min ? 12 : 20 - ((v - min) * 16) / (max - min)]);
  });
  return <svg className="league-sparkline" viewBox="0 0 64 24" width="64" height="24" aria-hidden="true">
    {segments.map((points, index) => {
      if (!points.length) return null;
      if (points.length === 1) return <circle key={index} cx={points[0][0]} cy={points[0][1]} r="1.4" fill="currentColor" />;
      const line = "M" + points.map((point) => point.join(" ")).join("L");
      return <g key={index}><path d={line + "V23H" + points[0][0] + "Z"} fill="currentColor" opacity=".14" />
        <path d={line} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
      </g>;
    })}
  </svg>;
}

function Missing() {
  return <span className="muted" title="Sem dados" aria-label="Sem dados">—</span>;
}

export function LeagueEconomyTable({ economy }: { economy: EconomySnapshot }) {
  // During hot reload the running desktop main may still return the previous shape.
  const primaryCurrency = economy.primaryCurrency ?? { id: "divine", name: "Divine Orb", iconUrl: null };
  return <>
    {economy.exaltedPerDivine ? (
      <p className="league-economy-rate">
        <Quote amount={1} coin={{ id: "divine", name: "Divine Orb", iconUrl: null }} /> =
        <Quote amount={economy.exaltedPerDivine} coin={{ id: "exalted", name: "Exalted Orb", iconUrl: null }} />
      </p>
    ) : null}
    <div className="league-economy-scroll" role="region" aria-label="Tabela de cotações da liga" tabIndex={0}>
      <table className="league-economy-table" aria-label="Cotações da liga">
        <thead><tr>
          <th scope="col">Item</th>
          <th scope="col" aria-sort="descending" title="Valor estimado na moeda de referência">Valor <span aria-hidden="true">↓</span></th>
          <th scope="col" title="Variação no par mais negociado">Últimos 7 dias</th>
          <th scope="col" title="Volume negociado por hora na moeda de referência">Volume / hora</th>
          <th scope="col" title="Cotação com a moeda mais negociada para este item">Par mais negociado</th>
        </tr></thead>
        <tbody>{economy.lines.map((line) => {
          const change = line.change7d;
          const tone = change != null && change > 0 ? "positive" : change != null && change < 0 ? "negative" : "neutral";
          return <tr key={line.id}>
            <th scope="row">
              <div className="league-item">
                <span className="league-item-art"><CoinArt coin={line} /></span>
                <span className="league-item-name">{line.name}</span>
                <button type="button" className="btn league-wiki"
                  aria-label={"Wiki de " + line.name} title={"Abrir na wiki: " + line.name}
                  onClick={() => void window.luminarch.openExternalUrl("https://www.poe2wiki.net/wiki/Special:Search?search=" + encodeURIComponent(line.name))}>
                  Wiki <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true"><path d="M8 3h5v5m0-5L7 9m5 0v4H3V4h4" /></svg>
                </button>
              </div>
            </th>
            <td><Swap amount={line.divineValue} coin={primaryCurrency} item={line} /></td>
            <td><div className="league-trend" data-tone={tone}>
              <Sparkline samples={line.sparkline ?? []} />
              {change !== null ? <span>{percent.format(change)}%</span> : <Missing />}
            </div></td>
            <td>{line.volumePerHour != null ? <Quote amount={line.volumePerHour} coin={primaryCurrency} /> : <Missing />}</td>
            <td>{line.popularPair ? <Swap amount={line.popularPair.currencyPerItem} coin={line.popularPair.currency} item={line} /> : <Missing />}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
  </>;
}
