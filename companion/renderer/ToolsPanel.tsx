import React, { useEffect, useMemo, useState } from "react";
import {
  buildCustomRegex,
  POE2_REGEX_LIMIT,
  POE2_REGEX_PRESETS,
  type WaystoneCheckResult
} from "../shared/poe2-tools";
import type { CompanionCopiedItem, EconomySnapshot, PriceCheckResponse } from "../shared/types";
import { CurrencyAmount, CurrencyIcon } from "./CurrencyIcon";

export function WaystoneAlertCard({ check }: { check: WaystoneCheckResult }) {
  const badgeCls = check.riskLevel === "danger" ? "err" : check.riskLevel === "caution" ? "warn" : "ok";
  const badgeText =
    check.riskLevel === "danger" ? "Perigosa" : check.riskLevel === "caution" ? "Atenção" : "Segura";

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">Waystone Checker {check.tier ? `· T${check.tier}` : ""}</h2>
        <span className={`badge ${badgeCls}`}>{badgeText}</span>
      </div>
      <p className="muted" style={{ margin: "0 0 8px", fontSize: 12 }}>
        {check.summaryPt}
      </p>
      {check.dangerMods.map((m) => (
        <div key={m.id} className="alert err" style={{ marginTop: 6 }}>
          <strong>{m.labelPt}</strong> — {m.reasonPt}
          <div className="mono" style={{ fontSize: 11, opacity: 0.85, marginTop: 2 }}>
            {m.matchedLine}
          </div>
        </div>
      ))}
      {check.cautionMods.map((m) => (
        <div key={m.id} className="alert info" style={{ marginTop: 6 }}>
          <strong>{m.labelPt}</strong> — {m.reasonPt}
        </div>
      ))}
      {check.goodMods.length > 0 && (
        <div className="row" style={{ marginTop: 8, gap: 6 }}>
          {check.goodMods.map((m) => (
            <span key={m.id} className="badge ok">
              + {m.labelPt}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

export function EconomyAndPricePanel({
  lastItem,
  onNotify
}: {
  lastItem: CompanionCopiedItem | null;
  onNotify: (text: string, type: "info" | "err") => void;
}) {
  const [priceRes, setPriceRes] = useState<PriceCheckResponse | null>(null);
  const [checking, setChecking] = useState(false);
  const [economy, setEconomy] = useState<EconomySnapshot | null>(null);
  const [econType, setEconType] = useState("Currency");
  const [loadingEcon, setLoadingEcon] = useState(false);

  async function loadEconomy(type = econType) {
    setLoadingEcon(true);
    const res = await window.luminarch.getEconomy(undefined, type);
    setLoadingEcon(false);
    if (!res.ok || !res.data) {
      onNotify(res.error ?? "Erro ao carregar cotações do poe.ninja.", "err");
      return;
    }
    setEconomy(res.data);
  }

  useEffect(() => {
    void loadEconomy(econType);
  }, [econType]);

  async function runCheckFromClipboard() {
    setChecking(true);
    const res = await window.luminarch.priceCheck(
      lastItem
        ? {
            name: lastItem.name || undefined,
            baseType: lastItem.base || undefined,
            rarity: lastItem.rarity,
            itemLevel: lastItem.itemLevel,
            corrupted: lastItem.corrupted
          }
        : undefined
    );
    setChecking(false);
    if (!res.ok) {
      onNotify(res.error ?? "Falha no price check.", "err");
      return;
    }
    setPriceRes(res);
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Price Check (Trade Oficial)</h2>
          <button
            type="button"
            className="btn primary"
            disabled={checking}
            onClick={() => void runCheckFromClipboard()}
          >
            {checking ? "Consultando..." : "Checar item (Ctrl+Alt+C)"}
          </button>
        </div>
        <p className="muted" style={{ margin: 0, fontSize: 12 }}>
          {lastItem
            ? `Pronto para consultar: ${lastItem.name || lastItem.base} (${lastItem.rarity})`
            : "Copie um item no PoE2 com Ctrl+Alt+C e clique em Checar item."}
        </p>

        {priceRes && (
          <div className="pd-inspector" style={{ marginTop: 12 }}>
            <div className="row space-between">
              <div>
                <strong>{priceRes.queryLabel}</strong>
                <div className="muted" style={{ fontSize: 11.5 }}>
                  Liga: {priceRes.league} · {priceRes.totalListings ?? 0} anúncio(s)
                  {priceRes.exaltedPerDivine ? (
                    <>
                      {" · "}
                      <CurrencyAmount amount={1} currency="divine" size={13} /> ≈{" "}
                      <CurrencyAmount amount={priceRes.exaltedPerDivine} currency="exalted" size={13} />
                    </>
                  ) : null}
                </div>
              </div>
              {priceRes.tradeUrl && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => void window.luminarch.openExternalUrl(priceRes.tradeUrl!)}
                >
                  Abrir no Trade
                </button>
              )}
            </div>

            {priceRes.medianPrice ? (
              <div className="row" style={{ marginTop: 10 }}>
                <span className="badge ok">
                  <CurrencyAmount
                    prefix="Mediana:"
                    amount={priceRes.medianPrice.amount}
                    currency={priceRes.medianPrice.currency}
                  />
                </span>
                {priceRes.minPrice && (
                  <span className="badge">
                    <CurrencyAmount
                      prefix="Mínimo:"
                      amount={priceRes.minPrice.amount}
                      currency={priceRes.minPrice.currency}
                    />
                  </span>
                )}
              </div>
            ) : (
              <p className="muted" style={{ marginTop: 8 }}>
                {priceRes.note ?? "Nenhum preço encontrado."}
              </p>
            )}

            {priceRes.listings && priceRes.listings.length > 0 && (
              <ul className="mod-list" style={{ marginTop: 10 }}>
                {priceRes.listings.map((l, i) => (
                  <li className="mod-item" key={i}>
                    <span>
                      {l.itemName}
                      {l.itemLevel ? ` (iLvl ${l.itemLevel})` : ""}
                    </span>
                    <span className="mod-meta">
                      <CurrencyAmount amount={l.priceAmount} currency={l.priceCurrency} size={14} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Economia da Liga (poe.ninja)</h2>
          <div className="row" style={{ gap: 6 }}>
            <select className="select" value={econType} onChange={(e) => setEconType(e.target.value)}>
              <option value="Currency">Currency</option>
              <option value="Essences">Essences</option>
              <option value="Fragments">Fragments</option>
              <option value="SoulCores">Soul Cores</option>
              <option value="Runes">Runes</option>
              <option value="Ritual">Ritual / Omens</option>
            </select>
            <button type="button" className="btn" disabled={loadingEcon} onClick={() => void loadEconomy(econType)}>
              {loadingEcon ? "..." : "Atualizar"}
            </button>
          </div>
        </div>

        {economy ? (
          <>
            <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>
              Liga ativa: <strong>{economy.league}</strong>
              {economy.exaltedPerDivine ? (
                <>
                  {" · "}
                  <CurrencyAmount amount={1} currency="divine" size={14} /> ={" "}
                  <CurrencyAmount amount={economy.exaltedPerDivine} currency="exalted" size={14} />
                </>
              ) : null}
            </div>
            <ul className="mod-list">
              {economy.lines.slice(0, 15).map((line) => (
                <li className="mod-item" key={line.id}>
                  <span className="currency-inline">
                    <CurrencyIcon currency={line.name} size={16} />
                    <span>{line.name}</span>
                  </span>
                  <span className="mod-meta">
                    {line.exaltedValue != null ? (
                      <CurrencyAmount amount={line.exaltedValue} currency="exalted" size={14} />
                    ) : (
                      <CurrencyAmount amount={line.divineValue} currency="divine" size={14} />
                    )}
                    {line.change7d != null ? ` (${line.change7d >= 0 ? "+" : ""}${line.change7d}%)` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            {loadingEcon ? "Carregando cotações do poe.ninja..." : "Clique em Atualizar para carregar cotações."}
          </p>
        )}
      </section>
    </div>
  );
}

export function RegexGeneratorPanel({
  defaultLang,
  onNotify
}: {
  defaultLang: "auto" | "pt" | "en";
  onNotify: (text: string, type: "info" | "err") => void;
}) {
  const [lang, setLang] = useState<"en" | "pt">(defaultLang === "pt" ? "pt" : "en");
  const [includeInput, setIncludeInput] = useState("");
  const [excludeInput, setExcludeInput] = useState("");
  const [matchAll, setMatchAll] = useState(false);

  const custom = useMemo(
    () => buildCustomRegex(includeInput, excludeInput, matchAll),
    [includeInput, excludeInput, matchAll]
  );

  async function copy(text: string, label: string) {
    if (!text) return;
    await window.luminarch.copyText(text);
    onNotify(`Regex copiada (${label}): cole direto na busca do PoE2!`, "info");
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Presets de Regex (1 clique)</h2>
          <select className="select" value={lang} onChange={(e) => setLang(e.target.value as "en" | "pt")}>
            <option value="en">Jogo em Inglês</option>
            <option value="pt">Jogo em Português</option>
          </select>
        </div>

        <div style={{ display: "grid", gap: 8 }}>
          {POE2_REGEX_PRESETS.map((preset) => {
            const value = lang === "pt" ? preset.pt : preset.en;
            return (
              <div key={preset.id} className="status-row">
                <div className="row space-between">
                  <div>
                    <strong>{preset.namePt}</strong>
                    <div className="muted" style={{ fontSize: 11.5 }}>
                      {preset.descPt}
                    </div>
                  </div>
                  <button type="button" className="btn primary" onClick={() => void copy(value, preset.namePt)}>
                    Copiar
                  </button>
                </div>
                <div className="mono muted" style={{ fontSize: 11, marginTop: 6, wordBreak: "break-all" }}>
                  {value}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Construtor Personalizado</h2>
          <span className={`badge ${custom.withinLimit ? "ok" : "err"}`}>
            {custom.length}/{POE2_REGEX_LIMIT}
          </span>
        </div>

        <div style={{ display: "grid", gap: 8 }}>
          <input
            className="input"
            placeholder="Incluir termos separados por vírgula (ex: movement speed, fire res)"
            value={includeInput}
            onChange={(e) => setIncludeInput(e.target.value)}
          />
          <input
            className="input"
            placeholder="Excluir termos com ! (ex: less recovery, temporal chains)"
            value={excludeInput}
            onChange={(e) => setExcludeInput(e.target.value)}
          />
          <label className="checkbox-row">
            <input type="checkbox" checked={matchAll} onChange={(e) => setMatchAll(e.target.checked)} />
            Exigir todos os termos de inclusão (AND em vez de OR)
          </label>
          <div className="row">
            <input className="input mono" style={{ flex: 1 }} readOnly value={custom.regex} placeholder="Regex gerada..." />
            <button
              type="button"
              className="btn primary"
              disabled={!custom.regex || !custom.withinLimit}
              onClick={() => void copy(custom.regex, "Personalizada")}
            >
              Copiar
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
