import { shortcutLabel } from "../shared/shortcuts";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { SurfaceNotice, type NoticeTone } from "./SurfaceNotice";
import { EmptyState } from "./EmptyState";
import { TuffCheckbox, TuffSearchField, TuffSelect, TuffTextField } from "./FormControls";
import {
  buildCustomRegex,
  POE2_REGEX_LIMIT,
  POE2_REGEX_PRESETS,
  type RegexCategory,
  type WaystoneCheckResult
} from "../shared/poe2-tools";
import type { CompanionCopiedItem, EconomySnapshot, PriceCheckResponse } from "../shared/types";
import { CurrencyAmount } from "./CurrencyIcon";
import { LeagueEconomyTable } from "./LeagueEconomyTable";
import { KeyCombo } from "./KeyHint";
import { TuffInset, TuffPanel, TuffShell, TuffShellHeader } from "./Surface";
import { playUiSound } from "./ui-sounds";
import { StatusPill } from "./StatusPill";
import "./regex-library.css";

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
          <SurfaceNotice key={m.id} tone="error" compact className="surface-notice-spaced">
            <strong>{m.labelPt}</strong> — {m.reasonPt}
            <div className="mono" style={{ fontSize: 11, opacity: 0.85, marginTop: 2 }}>
              {m.matchedLine}
            </div>
          </SurfaceNotice>
        ))}
        {check.cautionMods.map((m) => (
          <SurfaceNotice key={m.id} tone="warning" compact className="surface-notice-spaced">
            <strong>{m.labelPt}</strong> — {m.reasonPt}
          </SurfaceNotice>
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
  onNotify: (text: string, type: NoticeTone) => void;
}) {
  const [priceRes, setPriceRes] = useState<PriceCheckResponse | null>(null);
  const [checking, setChecking] = useState(false);
  const [economy, setEconomy] = useState<EconomySnapshot | null>(null);
  const [econType, setEconType] = useState("Currency");
  const [loadingEcon, setLoadingEcon] = useState(false);

  const economyRequest = useRef(0);
  const visibleEconomy = economy?.type === econType ? economy : null;

  async function loadEconomy(type: string) {
    const request = ++economyRequest.current;
    setLoadingEcon(true);
    try {
      const res = await window.luminarch.getEconomy(undefined, type);
      if (request !== economyRequest.current) return;
      if (!res.ok || !res.data) {
        onNotify(res.error ?? "Erro ao carregar cotações do poe.ninja.", "error");
        return;
      }
      setEconomy(res.data);
    } catch {
      if (request === economyRequest.current) onNotify("Erro ao carregar cotações do poe.ninja.", "error");
    } finally {
      if (request === economyRequest.current) setLoadingEcon(false);
    }
  }

  useEffect(() => {
    void loadEconomy(econType);
    return () => { economyRequest.current++; };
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
      onNotify(res.error ?? "Falha no price check.", "error");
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
          {lastItem ? <p className="muted" style={{ margin: 0, fontSize: 12 }}>Pronto para consultar: <strong>{lastItem.name || lastItem.base}</strong> ({lastItem.rarity})</p> :
            <EmptyState compact title="Nenhum item para consultar" description={<>Copie um item no jogo com <KeyCombo keys="Ctrl+Alt+C" size="xs" /> e clique em Checar item.</>}/>}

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
          subtitle={visibleEconomy ? `Liga ativa: ${visibleEconomy.league} · poe.ninja` : "Cotações em tempo real via poe.ninja"}
          aside={
            <>
              <TuffSelect aria-label="Categoria de economia" value={econType} onChange={(e) => setEconType(e.target.value)}>
                <option value="Currency">Currency</option>
                <option value="Essences">Essences</option>
                <option value="Fragments">Fragments</option>
                <option value="SoulCores">Soul Cores</option>
                <option value="Runes">Runes</option>
                <option value="Ritual">Ritual / Omens</option>
              </TuffSelect>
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
        <TuffPanel className="league-economy-panel">
          {visibleEconomy?.lines.length ? (
            <LeagueEconomyTable key={econType} economy={visibleEconomy} />
          ) : loadingEcon ? (
            <p className="muted league-economy-loading" role="status">Carregando cotações…</p>
          ) : (
            <EmptyState compact title="Sem cotações" description="Nenhum preço disponível nesta categoria. Clique em Atualizar para tentar de novo."/>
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

function RegexFavoriteButton({ favorite, onToggle }: { favorite: boolean; onToggle: () => void }) {
  return (
    <button type="button" className={`regex-star-btn${favorite ? " on" : ""}`} aria-pressed={favorite}
      aria-label={favorite ? "Remover dos favoritos" : "Favoritar"} title={favorite ? "Remover dos favoritos" : "Favoritar"}
      data-sound="none"
      onClick={event => { event.stopPropagation(); onToggle(); }}>
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor"
        fill={favorite ? "currentColor" : "none"} strokeWidth="1.7" strokeLinejoin="round">
        <path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9L12 3Z"/>
      </svg>
    </button>
  );
}

function RegexNavEnd({ count, selected }: { count?: number; selected: boolean }) {
  return (
    <span className="regex-nav-end">
      {count !== undefined && <span className="regex-nav-count mono">{count}</span>}
      <span className="regex-nav-check" aria-hidden="true">
        {selected && <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6"/></svg>}
      </span>
    </span>
  );
}

export function RegexGeneratorPanel({
  shortcut,
  defaultLang,
  onNotify
}: {
  shortcut: string | null;
  defaultLang: "auto" | "pt" | "en";
  onNotify: (text: string, type: NoticeTone) => void;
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
    onNotify(`Regex "${entry.namePt}" salva em Favoritas!`, "success");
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
    onNotify(`Regex copiada (${label}): cole direto na busca do PoE2!`, "success");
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
            {shortcut && <KeyCombo keys={shortcutLabel(shortcut)} size="xs" />}
          </span>
        }
      />
      <TuffPanel className="tuff-panel-flush">
        <div className="regex-shell">
      {/* Left Sidebar: Categories */}
      <aside className="regex-sidebar">
        <div className="regex-side-group">Biblioteca</div>
        <nav className="regex-nav" aria-label="Bibliotecas de regex">
          {REGEX_CATEGORY_META.filter((c) => c.group === "library").map((cat) => (
            <button
              key={cat.id}
              type="button"
              className="regex-nav-btn"
              aria-current={activeNav === cat.id ? "true" : undefined}
              onClick={() => setActiveNav(cat.id)}
            >
              <span className="regex-nav-label">{cat.label}</span>
              <RegexNavEnd count={counts[cat.id]} selected={activeNav === cat.id} />
            </button>
          ))}
        </nav>

        <div className="regex-side-group" style={{ marginTop: 12 }}>
          Ferramentas
        </div>
        <nav className="regex-nav" aria-label="Ferramentas de regex">
          {REGEX_CATEGORY_META.filter((c) => c.group === "tools").map((cat) => (
            <button
              key={cat.id}
              type="button"
              className="regex-nav-btn"
              aria-current={activeNav === cat.id ? "true" : undefined}
              onClick={() => setActiveNav(cat.id)}
            >
              <span className="regex-nav-label">{cat.label}</span>
              <RegexNavEnd count={counts[cat.id] || undefined} selected={activeNav === cat.id} />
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
              <TuffTextField
                aria-label="Nome da regex (opcional)"
                placeholder="Nome para salvar nos favoritos (opcional)"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
              />
              <TuffTextField
                aria-label="Termos para incluir"
                placeholder="Incluir termos separados por vírgula (ex: movement speed, fire res)"
                value={includeInput}
                onChange={(e) => setIncludeInput(e.target.value)}
              />
              <TuffTextField
                aria-label="Termos para excluir"
                placeholder="Excluir termos com ! (ex: less recovery, temporal chains)"
                value={excludeInput}
                onChange={(e) => setExcludeInput(e.target.value)}
              />
              <TuffCheckbox className="checkbox-row" checked={matchAll} onChange={(e) => setMatchAll(e.target.checked)}
                label="Exigir todos os termos de inclusão (AND em vez de OR)"
              />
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
              <TuffSearchField
                style={{ flex: 1 }}
                aria-label="Buscar regex"
                placeholder="Buscar regex por nome, descrição ou padrão..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onClear={() => setQuery("")}
              />
              <span className="muted mono" style={{ fontSize: 11.5, flexShrink: 0 }}>
                {filteredEntries.length} regex(es)
              </span>
            </div>

            <div className="regex-split">
              <div className="regex-list">
                {filteredEntries.length === 0 ? (
                  <EmptyState compact icon="search" title="Nenhuma regex encontrada" description="Tente outro termo ou filtro."/>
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
                        <RegexFavoriteButton favorite={isFav} onToggle={() => toggleFav(entry.id)} />
                        <button type="button" className="regex-row-body"
                          aria-current={isSel ? "true" : undefined}>
                          <span className="regex-row-title">
                            <span>{entry.namePt}</span>
                            <StatusPill size="sm" className="regex-cat-pill">{CATEGORY_BADGE_LABEL[entry.category]}</StatusPill>
                          </span>
                          <span className="muted regex-row-desc">{entry.descPt}</span>
                        </button>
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
                  <div className="regex-detail-title">
                    <RegexFavoriteButton favorite={favIds.includes(selectedEntry.id)} onToggle={() => toggleFav(selectedEntry.id)} />
                    <strong>{selectedEntry.namePt}</strong>
                  </div>
                  <div className="regex-detail-meta">
                    <StatusPill size="sm" className="regex-cat-pill">{CATEGORY_BADGE_LABEL[selectedEntry.category]}</StatusPill>
                    <span className="muted mono" style={{ fontSize: 11 }}>
                      {selectedEntry.value.length}/{POE2_REGEX_LIMIT} chars
                    </span>
                  </div>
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
