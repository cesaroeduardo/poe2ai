import React, { useEffect, useMemo, useState } from "react";
import {
  buildCustomRegex,
  POE2_REGEX_LIMIT,
  POE2_REGEX_PRESETS,
  type RegexCategory,
  type WaystoneCheckResult
} from "../shared/poe2-tools";
import type { CompanionCopiedItem, EconomySnapshot, PriceCheckResponse } from "../shared/types";
import { CurrencyAmount, CurrencyIcon } from "./CurrencyIcon";
import { KeyCombo } from "./KeyHint";
import { TuffInset, TuffPanel, TuffShell, TuffShellHeader } from "./Surface";
import { playUiSound } from "./ui-sounds";

export function WaystoneAlertCard({ check }: { check: WaystoneCheckResult }) {
  const badgeCls = check.riskLevel === "danger" ? "err" : check.riskLevel === "caution" ? "warn" : "ok";
  const badgeText =
    check.riskLevel === "danger" ? "Perigosa" : check.riskLevel === "caution" ? "Atenção" : "Segura";

  return (
    <TuffShell>
      <TuffShellHeader
        icon={
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        }
        title={`Waystone Checker${check.tier ? ` · T${check.tier}` : ""}`}
        subtitle={check.summaryPt}
        aside={<span className={`badge ${badgeCls}`}>{badgeText}</span>}
      />
      <TuffPanel>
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
      </TuffPanel>
    </TuffShell>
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
    <div style={{ display: "grid", gap: 14 }}>
      <TuffShell>
        <TuffShellHeader
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          }
          title="Price Check"
          subtitle="Consulta direta no Trade Oficial do PoE2"
          aside={
            <button
              type="button"
              className="btn primary"
              disabled={checking}
              onClick={() => void runCheckFromClipboard()}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <span>{checking ? "Consultando..." : "Checar item"}</span>
              {!checking && <KeyCombo keys="Ctrl+Alt+C" size="xs" tone="on-primary" />}
            </button>
          }
        />
        <TuffPanel>
          <p className="muted" style={{ margin: 0, fontSize: 12, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 4 }}>
            {lastItem ? (
              <span>
                Pronto para consultar: <strong style={{ color: "#ffffff" }}>{lastItem.name || lastItem.base}</strong> ({lastItem.rarity})
              </span>
            ) : (
              <>
                <span>Copie um item no PoE2 com</span>
                <KeyCombo keys="Ctrl+Alt+C" size="xs" />
                <span>e clique em Checar item.</span>
              </>
            )}
          </p>

          {priceRes && (
            <TuffInset className="tuff-build-inset">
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
            </TuffInset>
          )}
        </TuffPanel>
      </TuffShell>

      <TuffShell>
        <TuffShellHeader
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
              <polyline points="16 7 22 7 22 13" />
            </svg>
          }
          title="Economia da Liga"
          subtitle={economy ? `Liga ativa: ${economy.league} · poe.ninja` : "Cotações em tempo real via poe.ninja"}
          aside={
            <>
              <select className="select" value={econType} onChange={(e) => setEconType(e.target.value)}>
                <option value="Currency">Currency</option>
                <option value="Essences">Essences</option>
                <option value="Fragments">Fragments</option>
                <option value="SoulCores">Soul Cores</option>
                <option value="Runes">Runes</option>
                <option value="Ritual">Ritual / Omens</option>
              </select>
              <button type="button" className="btn" disabled={loadingEcon} onClick={() => void loadEconomy(econType)}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                  <path d="M3 3v5h5" />
                  <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                  <path d="M16 16h5v5" />
                </svg>
                <span>{loadingEcon ? "..." : "Atualizar"}</span>
              </button>
            </>
          }
        />
        <TuffPanel>
          {economy ? (
            <>
              {economy.exaltedPerDivine ? (
                <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>
                  <CurrencyAmount amount={1} currency="divine" size={14} /> ={" "}
                  <CurrencyAmount amount={economy.exaltedPerDivine} currency="exalted" size={14} />
                </div>
              ) : null}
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
        </TuffPanel>
      </TuffShell>
    </div>
  );
}

type RegexNavId = "all" | "favs" | RegexCategory | "builder";

type SavedCustomRegex = {
  id: string;
  namePt: string;
  descPt: string;
  regex: string;
};

const REGEX_CATEGORY_META: Array<{ id: RegexNavId; label: string; group: "library" | "tools" }> = [
  { id: "all", label: "Todas", group: "library" },
  { id: "favs", label: "Favoritas", group: "library" },
  { id: "vendor", label: "Loja / Vendor", group: "library" },
  { id: "waystone", label: "Waystones", group: "library" },
  { id: "stash", label: "Baú / Salvage", group: "library" },
  { id: "tablet", label: "Tablets & Relíquias", group: "library" },
  { id: "class", label: "Classes & Builds", group: "library" },
  { id: "builder", label: "Construtor", group: "tools" }
];

const QUICK_BUILDER_CHIPS: Array<{ label: string; en: string; pt: string; kind: "inc" | "exc" }> = [
  { label: "Move Speed", en: "movement speed", pt: "velocidade de movimento", kind: "inc" },
  { label: "Vida Máxima", en: "maximum life", pt: "vida m.xima", kind: "inc" },
  { label: "Res Elemental", en: "(fire|cold|lightning) res", pt: "resist.ncia a (fogo|gelo|raio)", kind: "inc" },
  { label: "Res Caos", en: "chaos res", pt: "resist.ncia a caos", kind: "inc" },
  { label: "Spirit", en: "to spirit", pt: "de esp.rito", kind: "inc" },
  { label: "+Nível Skills", en: "level of all", pt: "n.vel de todas", kind: "inc" },
  { label: "Raridade", en: "rarity", pt: "raridade", kind: "inc" },
  { label: "Engastes", en: "sockets:", pt: "engastes:", kind: "inc" },
  { label: "-Res Máxima", en: "maximum player res", pt: "resist.ncias m.ximas", kind: "exc" },
  { label: "Menor Recup.", en: "less recovery", pt: "menor taxa de recupera", kind: "exc" },
  { label: "Penetração", en: "penetrates", pt: "penetra", kind: "exc" },
  { label: "Temp. Chains", en: "temporal chains", pt: "correntes temporais", kind: "exc" }
];

const CATEGORY_BADGE_LABEL: Record<RegexCategory | "custom", string> = {
  vendor: "Vendor",
  waystone: "Waystone",
  stash: "Baú",
  tablet: "Tablet",
  class: "Build",
  custom: "Salva"
};

export function RegexGeneratorPanel({
  defaultLang,
  onNotify
}: {
  defaultLang: "auto" | "pt" | "en";
  onNotify: (text: string, type: "info" | "err") => void;
}) {
  const [lang, setLang] = useState<"en" | "pt">(defaultLang === "pt" ? "pt" : "en");
  const [activeNav, setActiveNav] = useState<RegexNavId>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(POE2_REGEX_PRESETS[0]?.id ?? "");

  const [favIds, setFavIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("luminarch_regex_favs");
      return raw ? (JSON.parse(raw) as string[]) : ["boots-ms", "waystone-safe"];
    } catch {
      return ["boots-ms", "waystone-safe"];
    }
  });

  const [savedCustom, setSavedCustom] = useState<SavedCustomRegex[]>(() => {
    try {
      const raw = localStorage.getItem("luminarch_regex_custom");
      return raw ? (JSON.parse(raw) as SavedCustomRegex[]) : [];
    } catch {
      return [];
    }
  });

  const [customName, setCustomName] = useState("");
  const [includeInput, setIncludeInput] = useState("");
  const [excludeInput, setExcludeInput] = useState("");
  const [matchAll, setMatchAll] = useState(false);

  const custom = useMemo(
    () => buildCustomRegex(includeInput, excludeInput, matchAll),
    [includeInput, excludeInput, matchAll]
  );

  function toggleFav(id: string) {
    setFavIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem("luminarch_regex_favs", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    playUiSound("click");
  }

  function saveCustomPreset() {
    if (!custom.regex || !custom.withinLimit) return;
    const entry: SavedCustomRegex = {
      id: `custom-${Date.now()}`,
      namePt: customName.trim() || "Regex Personalizada",
      descPt: [includeInput && `Incluir: ${includeInput}`, excludeInput && `Excluir: ${excludeInput}`]
        .filter(Boolean)
        .join(" · "),
      regex: custom.regex
    };
    const nextSaved = [entry, ...savedCustom];
    setSavedCustom(nextSaved);
    try {
      localStorage.setItem("luminarch_regex_custom", JSON.stringify(nextSaved));
    } catch {
      // ignore
    }
    toggleFav(entry.id);
    setCustomName("");
    playUiSound("success");
    onNotify(`Regex "${entry.namePt}" salva em Favoritas!`, "info");
  }

  function deleteCustomPreset(id: string) {
    const nextSaved = savedCustom.filter((x) => x.id !== id);
    setSavedCustom(nextSaved);
    setFavIds((prev) => prev.filter((x) => x !== id));
    try {
      localStorage.setItem("luminarch_regex_custom", JSON.stringify(nextSaved));
    } catch {
      // ignore
    }
    playUiSound("toggleOff");
  }

  function appendChip(term: string, kind: "inc" | "exc") {
    const setter = kind === "inc" ? setIncludeInput : setExcludeInput;
    setter((prev) => {
      const parts = prev
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.includes(term)) return prev;
      return [...parts, term].join(", ");
    });
    playUiSound("click");
  }

  const allEntries = useMemo(() => {
    const presetEntries = POE2_REGEX_PRESETS.map((p) => ({
      id: p.id,
      category: p.category as RegexCategory | "custom",
      namePt: p.namePt,
      descPt: p.descPt,
      value: lang === "pt" ? p.pt : p.en,
      isCustom: false
    }));
    const customEntries = savedCustom.map((c) => ({
      id: c.id,
      category: "custom" as const,
      namePt: c.namePt,
      descPt: c.descPt || "Criada no construtor personalizado.",
      value: c.regex,
      isCustom: true
    }));
    return [...customEntries, ...presetEntries];
  }, [lang, savedCustom]);

  const counts = useMemo(() => {
    const map: Record<RegexNavId, number> = {
      all: allEntries.length,
      favs: allEntries.filter((e) => favIds.includes(e.id)).length,
      vendor: allEntries.filter((e) => e.category === "vendor").length,
      waystone: allEntries.filter((e) => e.category === "waystone").length,
      stash: allEntries.filter((e) => e.category === "stash").length,
      tablet: allEntries.filter((e) => e.category === "tablet").length,
      class: allEntries.filter((e) => e.category === "class").length,
      builder: savedCustom.length
    };
    return map;
  }, [allEntries, favIds, savedCustom.length]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allEntries.filter((e) => {
      if (activeNav === "favs" && !favIds.includes(e.id)) return false;
      if (activeNav !== "all" && activeNav !== "favs" && activeNav !== "builder" && e.category !== activeNav) {
        return false;
      }
      if (!q) return true;
      return (
        e.namePt.toLowerCase().includes(q) ||
        e.descPt.toLowerCase().includes(q) ||
        e.value.toLowerCase().includes(q) ||
        CATEGORY_BADGE_LABEL[e.category].toLowerCase().includes(q)
      );
    });
  }, [allEntries, activeNav, favIds, query]);

  const selectedEntry =
    filteredEntries.find((e) => e.id === selectedId) ?? filteredEntries[0] ?? null;

  async function copy(text: string, label: string) {
    if (!text) return;
    await window.luminarch.copyText(text);
    playUiSound("success");
    onNotify(`Regex copiada (${label}): cole direto na busca do PoE2!`, "info");
  }

  return (
    <TuffShell>
      <TuffShellHeader
        icon={
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
          </svg>
        }
        title="Biblioteca de Regex"
        subtitle="Filtros rápidos para Vendor, Waystones, Baú e Overlay"
        aside={
          <span className="row" style={{ gap: 6 }}>
            <span className="muted" style={{ fontSize: 11.5 }}>Quick-Picker</span>
            <KeyCombo keys="Alt+R" size="xs" />
          </span>
        }
      />
      <TuffPanel className="tuff-panel-flush">
        <div className="regex-shell">
      {/* Left Sidebar: Categories */}
      <aside className="regex-sidebar">
        <div className="regex-side-group">Biblioteca</div>
        <nav className="regex-nav">
          {REGEX_CATEGORY_META.filter((c) => c.group === "library").map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`regex-nav-btn ${activeNav === cat.id ? "active" : ""}`}
              onClick={() => setActiveNav(cat.id)}
            >
              <span>
                {cat.id === "favs" ? "★ " : ""}
                {cat.label}
              </span>
              <span className="regex-nav-count mono">{counts[cat.id]}</span>
            </button>
          ))}
        </nav>

        <div className="regex-side-group" style={{ marginTop: 12 }}>
          Ferramentas
        </div>
        <nav className="regex-nav">
          {REGEX_CATEGORY_META.filter((c) => c.group === "tools").map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`regex-nav-btn ${activeNav === cat.id ? "active" : ""}`}
              onClick={() => setActiveNav(cat.id)}
            >
              <span>{cat.label}</span>
              {counts[cat.id] > 0 && <span className="regex-nav-count mono">{counts[cat.id]}</span>}
            </button>
          ))}
        </nav>

        <div className="regex-side-footer">
          <div className="status-label" style={{ marginBottom: 4 }}>
            Idioma do jogo
          </div>
          <div className="regex-lang-seg">
            <button
              type="button"
              className={lang === "en" ? "active" : ""}
              onClick={() => setLang("en")}
            >
              EN
            </button>
            <button
              type="button"
              className={lang === "pt" ? "active" : ""}
              onClick={() => setLang("pt")}
            >
              PT-BR
            </button>
          </div>
        </div>
      </aside>

      {/* Right Main Area */}
      <div className="regex-main">
        {activeNav === "builder" ? (
          <div className="regex-builder-pane">
            <div className="card-head" style={{ marginBottom: 8 }}>
              <h2 className="card-title">Construtor de Regex Personalizada</h2>
              <span className={`badge ${custom.withinLimit ? "ok" : "err"}`}>
                {custom.length}/{POE2_REGEX_LIMIT}
              </span>
            </div>

            <div className="regex-chip-section">
              <div className="status-label" style={{ marginBottom: 6 }}>
                Clique para incluir (+)
              </div>
              <div className="regex-chips">
                {QUICK_BUILDER_CHIPS.filter((c) => c.kind === "inc").map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    className="regex-chip inc"
                    onClick={() => appendChip(lang === "pt" ? chip.pt : chip.en, "inc")}
                  >
                    + {chip.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="regex-chip-section">
              <div className="status-label" style={{ marginBottom: 6 }}>
                Clique para excluir (!)
              </div>
              <div className="regex-chips">
                {QUICK_BUILDER_CHIPS.filter((c) => c.kind === "exc").map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    className="regex-chip exc"
                    onClick={() => appendChip(lang === "pt" ? chip.pt : chip.en, "exc")}
                  >
                    ! {chip.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "grid", gap: 8 }}>
              <input
                className="input"
                placeholder="Nome para salvar nos favoritos (opcional)"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
              />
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
            </div>

            <div className="regex-preview-box">
              <div className="status-label" style={{ marginBottom: 4 }}>
                Regex gerada
              </div>
              <div className="mono" style={{ fontSize: 12, wordBreak: "break-all", minHeight: 20 }}>
                {custom.regex || <span className="muted">Adicione termos acima para gerar a regex...</span>}
              </div>
              <div className="row" style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={!custom.regex || !custom.withinLimit}
                  onClick={() => void copy(custom.regex, customName || "Personalizada")}
                >
                  Copiar Regex
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!custom.regex || !custom.withinLimit}
                  onClick={saveCustomPreset}
                >
                  ★ Salvar em Favoritas
                </button>
                {(includeInput || excludeInput) && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setIncludeInput("");
                      setExcludeInput("");
                    }}
                  >
                    Limpar
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="regex-topbar">
              <div className="regex-search-wrap">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                <input
                  className="regex-search-input"
                  type="search"
                  placeholder="Buscar regex por nome, descrição ou padrão..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                {query && (
                  <button type="button" className="regex-search-clear" onClick={() => setQuery("")}>
                    ×
                  </button>
                )}
              </div>
              <span className="muted mono" style={{ fontSize: 11.5, flexShrink: 0 }}>
                {filteredEntries.length} regex(es)
              </span>
            </div>

            <div className="regex-split">
              <div className="regex-list">
                {filteredEntries.length === 0 ? (
                  <div className="muted" style={{ padding: 18, fontSize: 12.5 }}>
                    Nenhuma regex encontrada para "{query}".
                  </div>
                ) : (
                  filteredEntries.map((entry) => {
                    const isFav = favIds.includes(entry.id);
                    const isSel = selectedEntry?.id === entry.id;
                    return (
                      <div
                        key={entry.id}
                        className={`regex-row ${isSel ? "selected" : ""}`}
                        onClick={() => setSelectedId(entry.id)}
                      >
                        <button
                          type="button"
                          className={`regex-star-btn ${isFav ? "on" : ""}`}
                          title={isFav ? "Remover dos favoritos" : "Favoritar"}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFav(entry.id);
                          }}
                        >
                          {isFav ? "★" : "☆"}
                        </button>
                        <div className="regex-row-body">
                          <div className="regex-row-title">
                            <span>{entry.namePt}</span>
                            <span className="badge" style={{ fontSize: 10, padding: "1px 6px" }}>
                              {CATEGORY_BADGE_LABEL[entry.category]}
                            </span>
                          </div>
                          <div className="muted regex-row-desc">{entry.descPt}</div>
                        </div>
                        <button
                          type="button"
                          className="btn primary"
                          style={{ padding: "5px 10px", fontSize: 11.5 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            void copy(entry.value, entry.namePt);
                          }}
                        >
                          Copiar
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              {selectedEntry && (
                <div className="regex-detail">
                  <div className="row space-between" style={{ marginBottom: 6 }}>
                    <span className="badge">{CATEGORY_BADGE_LABEL[selectedEntry.category]}</span>
                    <span className="muted mono" style={{ fontSize: 11 }}>
                      {selectedEntry.value.length}/{POE2_REGEX_LIMIT} chars
                    </span>
                  </div>
                  <strong style={{ fontSize: 14, display: "block", marginBottom: 4 }}>
                    {selectedEntry.namePt}
                  </strong>
                  <p className="muted" style={{ fontSize: 12, margin: "0 0 10px", lineHeight: 1.45 }}>
                    {selectedEntry.descPt}
                  </p>
                  <div className="regex-code-preview mono">{selectedEntry.value}</div>
                  <div className="row" style={{ marginTop: 10 }}>
                    <button
                      type="button"
                      className="btn primary"
                      style={{ flex: 1 }}
                      onClick={() => void copy(selectedEntry.value, selectedEntry.namePt)}
                    >
                      Copiar para o PoE2
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => toggleFav(selectedEntry.id)}
                    >
                      {favIds.includes(selectedEntry.id) ? "★ Favorita" : "☆ Favoritar"}
                    </button>
                    {selectedEntry.isCustom && (
                      <button
                        type="button"
                        className="btn danger"
                        onClick={() => deleteCustomPreset(selectedEntry.id)}
                      >
                        Excluir
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
      </TuffPanel>
    </TuffShell>
  );
}
