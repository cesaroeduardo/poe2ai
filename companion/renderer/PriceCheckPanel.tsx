import { RefreshActionButton } from "./RefreshActionButton";
import React, { useEffect, useMemo, useState } from "react";
import {
  applyPriceCheckPreset,
  createFiltersFromItem,
  type PriceCheckCurrency,
  type PriceCheckFilters,
  type PriceCheckIndexedAge,
  type PriceCheckOnlineStatus,
  type PriceCheckPreset,
  type PriceCheckRangeFilter,
  type PriceCheckRarityFilter,
  type PriceCheckTriState
} from "../shared/price-check";
import type { CompanionCopiedItem, PriceCheckResponse } from "../shared/types";
import { AlertTriangleIcon, SlidersIcon } from "./BuildIcons";
import { CurrencyAmount } from "./CurrencyIcon";
import { EmptyState } from "./EmptyState";
import { TuffCheckbox, TuffNumberField, TuffSelect } from "./FormControls";
import { KeyCombo } from "./KeyHint";
import { StatusPill } from "./StatusPill";
import { TuffInset, TuffPanel, TuffShell, TuffShellHeader } from "./Surface";
import { SurfaceNotice } from "./SurfaceNotice";
import type { NoticeTone } from "./SurfaceNotice";
import "./price-check.css";

function formatListingAge(iso?: string | null): string {
  if (!iso) return "—";
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "—";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const days = Math.floor(hr / 24);
  return `${days}d`;
}

function modBadgeLabel(kind: string, tier?: number, origin?: string | null): string | null {
  if (tier && origin) {
    const p = origin.toLowerCase().startsWith("prefix") ? "P" : origin.toLowerCase().startsWith("suffix") ? "S" : "T";
    return `${p}${tier}`;
  }
  const k = kind.toLowerCase();
  if (k === "implicit") return "Implícito";
  if (k === "rune") return "Runa";
  if (k === "enchant") return "Encantamento";
  return null;
}

type RangeKey = "ilvl" | "quality" | "runeSockets" | "armour" | "evasion" | "energyShield" | "dps" | "pdps" | "crit" | "aps";

export function PriceCheckPanel({
  lastItem,
  onNotify
}: {
  lastItem: CompanionCopiedItem | null;
  onNotify: (text: string, type: NoticeTone) => void;
}) {
  const itemKey = lastItem ? `${lastItem.capturedAt}|${lastItem.name}|${lastItem.base}` : "none";
  const [filters, setFilters] = useState<PriceCheckFilters | null>(() =>
    lastItem ? createFiltersFromItem(lastItem) : null
  );
  const [priceRes, setPriceRes] = useState<PriceCheckResponse | null>(null);
  const [checking, setChecking] = useState(false);
  const [showFilters, setShowFilters] = useState(true);
  const [cooldownSec, setCooldownSec] = useState(0);

  useEffect(() => {
    if (lastItem) {
      setFilters(createFiltersFromItem(lastItem));
      setPriceRes(null);
    } else {
      setFilters(null);
    }
  }, [itemKey, lastItem]);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const id = window.setInterval(() => {
      setCooldownSec((s) => (s > 1 ? s - 1 : 0));
    }, 1_000);
    return () => window.clearInterval(id);
  }, [cooldownSec]);

  const isUnique = filters?.rarity === "unique";
  const presets: Array<{ id: PriceCheckPreset; label: string }> = isUnique
    ? [
        { id: "exact", label: "Exato" },
        { id: "broad-10", label: "Amplo (-10%)" },
        { id: "roll-80", label: "80%" },
        { id: "roll-70", label: "70%" }
      ]
    : [
        { id: "crafting-base", label: "Base de Craft" },
        { id: "quick", label: "Busca Rápida" },
        { id: "broad-10", label: "Amplo (-10%)" }
      ];

  const equipFields = useMemo(() => {
    if (!filters) return [];
    const candidates: Array<{ key: RangeKey; label: string }> = [
      { key: "armour", label: "Armadura" },
      { key: "evasion", label: "Evasão" },
      { key: "energyShield", label: "Escudo de Energia" },
      { key: "dps", label: "DPS" },
      { key: "pdps", label: "DPS Físico" },
      { key: "crit", label: "Crítico %" },
      { key: "aps", label: "APS" }
    ];
    return candidates.filter((c) => filters[c.key].min !== undefined || filters[c.key].enabled);
  }, [filters]);

  function updateRange(key: RangeKey, patch: Partial<PriceCheckRangeFilter>) {
    setFilters((prev) => (prev ? { ...prev, [key]: { ...prev[key], ...patch } } : prev));
  }

  async function runCheck(forceRefresh = false) {
    if (checking || cooldownSec > 0) return;
    setChecking(true);
    try {
      const res = await window.luminarch.priceCheck(
        filters
          ? {
              filters,
              forceRefresh
            }
          : undefined
      );
      if (!res.ok) {
        const waitMatch = res.error?.match(/(\d+)\s*s/);
        if (waitMatch) {
          setCooldownSec(Number.parseInt(waitMatch[1], 10) || 5);
        }
        onNotify(res.error ?? "Falha no price check.", "error");
        return;
      }
      setPriceRes(res);
      if (res.rateLimit?.waitSeconds && res.rateLimit.waitSeconds > 0) {
        setCooldownSec(res.rateLimit.waitSeconds);
      }
    } finally {
      setChecking(false);
    }
  }

  const activeModCount = filters?.mods.filter((m) => m.enabled).length ?? 0;

  return (
    <TuffShell>
      <TuffShellHeader
        icon={
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        }
        title="Price Check"
        subtitle="Filtros no padrão PoE Overlay com proteção de rate limit da GGG"
        aside={
          <div className="character-build-actions">
            {filters && (
              <button
                type="button"
                className="btn build-btn-icon"
                aria-expanded={showFilters}
                onClick={() => setShowFilters((v) => !v)}
              >
                <SlidersIcon size={13} />
                <span>Filtros ({activeModCount})</span>
              </button>
            )}
            <button
              type="button"
              className="btn primary"
              disabled={checking || cooldownSec > 0}
              onClick={() => void runCheck(false)}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <span>
                {checking
                  ? "Consultando…"
                  : cooldownSec > 0
                    ? `Aguarde ${cooldownSec}s`
                    : "Buscar no Trade"}
              </span>
              {!checking && cooldownSec === 0 && <KeyCombo keys="Ctrl+Alt+C" size="xs" tone="on-primary" />}
            </button>
          </div>
        }
      />

      <TuffPanel className="pc-panel">
        {!lastItem || !filters ? (
          <EmptyState
            compact
            title="Nenhum item para consultar"
            description={
              <>
                Copie um item no jogo com <KeyCombo keys="Ctrl+Alt+C" size="xs" /> para liberar os filtros e consultar o Trade oficial.
              </>
            }
          />
        ) : (
          <>
            <div className="pc-presets-bar">
              <div>
                <strong>{lastItem.name || lastItem.base}</strong>{" "}
                <span className="muted" style={{ fontSize: 12 }}>
                  {lastItem.base && lastItem.base !== lastItem.name ? `${lastItem.base} · ` : ""}
                  {lastItem.rarity}
                  {lastItem.itemLevel ? ` · iLvl ${lastItem.itemLevel}` : ""}
                </span>
              </div>
              <div className="pc-presets-group" role="group" aria-label="Perfis de busca">
                {presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`tab-btn${filters.preset === p.id ? " active" : ""}`}
                    onClick={() => setFilters((prev) => (prev ? applyPriceCheckPreset(prev, p.id, lastItem.itemLevel) : prev))}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {showFilters && (
              <div className="pc-filters-grid">
                <TuffInset>
                  <p className="pc-section-title">Propriedades do item</p>
                  <div className="pc-props-row">
                    <TuffSelect
                      className="tuff-field-sm"
                      aria-label="Raridade"
                      value={filters.rarity}
                      onChange={(e) => setFilters({ ...filters, rarity: e.target.value as PriceCheckRarityFilter })}
                    >
                      <option value="">Qualquer raridade</option>
                      <option value="normal">Normal</option>
                      <option value="magic">Mágico</option>
                      <option value="rare">Raro</option>
                      <option value="unique">Único</option>
                      <option value="nonunique">Não-único</option>
                    </TuffSelect>

                    <TuffSelect
                      className="tuff-field-sm"
                      aria-label="Corrompido"
                      value={filters.corrupted}
                      onChange={(e) => setFilters({ ...filters, corrupted: e.target.value as PriceCheckTriState })}
                    >
                      <option value="any">Corrupção: qualquer</option>
                      <option value="false">Não corrompido</option>
                      <option value="true">Corrompido</option>
                    </TuffSelect>

                    <div className="pc-range-chip">
                      <TuffCheckbox
                        label="iLvl"
                        checked={filters.ilvl.enabled}
                        onChange={(e) => updateRange("ilvl", { enabled: e.target.checked })}
                      />
                      <TuffNumberField
                        compact
                        label="Mín"
                        min={1}
                        max={100}
                        value={filters.ilvl.min ?? ""}
                        onChange={(e) =>
                          updateRange("ilvl", {
                            min: e.target.value === "" ? undefined : Number(e.target.value)
                          })
                        }
                      />
                    </div>

                    <div className="pc-range-chip">
                      <TuffCheckbox
                        label="Qualidade"
                        checked={filters.quality.enabled}
                        onChange={(e) => updateRange("quality", { enabled: e.target.checked })}
                      />
                      <TuffNumberField
                        compact
                        label="Mín"
                        suffix="%"
                        min={0}
                        max={30}
                        value={filters.quality.min ?? ""}
                        onChange={(e) =>
                          updateRange("quality", {
                            min: e.target.value === "" ? undefined : Number(e.target.value)
                          })
                        }
                      />
                    </div>

                    <div className="pc-range-chip">
                      <TuffCheckbox
                        label="Sockets"
                        checked={filters.runeSockets.enabled}
                        onChange={(e) => updateRange("runeSockets", { enabled: e.target.checked })}
                      />
                      <TuffNumberField
                        compact
                        label="Mín"
                        min={0}
                        max={6}
                        value={filters.runeSockets.min ?? ""}
                        onChange={(e) =>
                          updateRange("runeSockets", {
                            min: e.target.value === "" ? undefined : Number(e.target.value)
                          })
                        }
                      />
                    </div>

                    {equipFields.map(({ key, label }) => (
                      <div key={key} className="pc-range-chip">
                        <TuffCheckbox
                          label={label}
                          checked={filters[key].enabled}
                          onChange={(e) => updateRange(key, { enabled: e.target.checked })}
                        />
                        <TuffNumberField
                          compact
                          label="Mín"
                          value={filters[key].min ?? ""}
                          onChange={(e) =>
                            updateRange(key, {
                              min: e.target.value === "" ? undefined : Number(e.target.value)
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </TuffInset>

                {filters.mods.length > 0 && (
                  <TuffInset>
                    <p className="pc-section-title">
                      Modificadores ({activeModCount} de {filters.mods.length} selecionados)
                    </p>
                    <div className="pc-mods-list">
                      {filters.mods.map((mod) => {
                        const tag = modBadgeLabel(mod.kind, mod.tier, mod.origin);
                        return (
                          <div key={mod.id} className={`pc-mod-row${mod.enabled ? "" : " is-disabled"}`}>
                            <TuffCheckbox
                              label=""
                              aria-label={`Filtrar ${mod.text}`}
                              checked={mod.enabled}
                              onChange={(e) => {
                                const enabled = e.target.checked;
                                setFilters((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        mods: prev.mods.map((m) => (m.id === mod.id ? { ...m, enabled } : m))
                                      }
                                    : prev
                                );
                              }}
                            />
                            <div className="pc-mod-text">
                              {tag && <StatusPill tone="neutral" size="sm">{tag}</StatusPill>}
                              <span>{mod.text}</span>
                            </div>
                            {mod.value !== undefined && (
                              <div className="pc-mod-bounds">
                                <TuffNumberField
                                  compact
                                  label="Mín"
                                  value={mod.min ?? ""}
                                  onChange={(e) => {
                                    const val = e.target.value === "" ? undefined : Number(e.target.value);
                                    setFilters((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            mods: prev.mods.map((m) =>
                                              m.id === mod.id ? { ...m, min: val, enabled: true } : m
                                            )
                                          }
                                        : prev
                                    );
                                  }}
                                />
                                <TuffNumberField
                                  compact
                                  label="Máx"
                                  value={mod.max ?? ""}
                                  onChange={(e) => {
                                    const val = e.target.value === "" ? undefined : Number(e.target.value);
                                    setFilters((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            mods: prev.mods.map((m) =>
                                              m.id === mod.id ? { ...m, max: val, enabled: true } : m
                                            )
                                          }
                                        : prev
                                    );
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </TuffInset>
                )}

                <TuffInset>
                  <p className="pc-section-title">Opções do Trade</p>
                  <div className="pc-trade-controls">
                    <TuffSelect
                      className="tuff-field-sm"
                      aria-label="Status do vendedor"
                      value={filters.status}
                      onChange={(e) => setFilters({ ...filters, status: e.target.value as PriceCheckOnlineStatus })}
                    >
                      <option value="online">Online</option>
                      <option value="securable">Instant Buyout</option>
                      <option value="any">Qualquer status</option>
                    </TuffSelect>

                    <TuffSelect
                      className="tuff-field-sm"
                      aria-label="Moeda do preço"
                      value={filters.currency}
                      onChange={(e) => setFilters({ ...filters, currency: e.target.value as PriceCheckCurrency })}
                    >
                      <option value="">Qualquer moeda</option>
                      <option value="exalted">Exalted Orb</option>
                      <option value="divine">Divine Orb</option>
                      <option value="chaos">Chaos Orb</option>
                      <option value="regal">Regal Orb</option>
                    </TuffSelect>

                    <TuffSelect
                      className="tuff-field-sm"
                      aria-label="Tempo anunciado"
                      value={filters.indexed}
                      onChange={(e) => setFilters({ ...filters, indexed: e.target.value as PriceCheckIndexedAge })}
                    >
                      <option value="">Qualquer data</option>
                      <option value="1hour">Última 1 hora</option>
                      <option value="3hours">Últimas 3 horas</option>
                      <option value="12hours">Últimas 12 horas</option>
                      <option value="1day">Último dia</option>
                      <option value="3days">Últimos 3 dias</option>
                      <option value="1week">Última semana</option>
                    </TuffSelect>

                    <TuffCheckbox
                      label="Agrupar por conta"
                      checked={filters.collapseByAccount}
                      onChange={(e) => setFilters({ ...filters, collapseByAccount: e.target.checked })}
                    />
                  </div>
                </TuffInset>
              </div>
            )}
          </>
        )}

        {priceRes && (
          <TuffInset className="tuff-build-inset">
            <div className="row space-between" style={{ gap: 8, flexWrap: "wrap" }}>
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
              <div className="character-build-actions">
                {priceRes.cached ? (
                  <StatusPill tone="positive" size="sm">Cache local</StatusPill>
                ) : priceRes.rateLimit?.remaining !== null && priceRes.rateLimit?.limit ? (
                  <StatusPill
                    tone={priceRes.rateLimit.remaining <= 1 ? "warning" : "neutral"}
                    size="sm"
                  >
                    Janela Trade: {priceRes.rateLimit.remaining}/{priceRes.rateLimit.limit}
                  </StatusPill>
                ) : null}
                <RefreshActionButton size={13} aria-busy={checking}
                  type="button"
                  className="btn build-btn-icon"
                  disabled={checking || cooldownSec > 0}
                  title="Atualizar ignorando cache"
                  onClick={() => void runCheck(true)}
                >
                  <span>Atualizar</span>
                </RefreshActionButton>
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
            </div>

            {priceRes.unresolvedMods && priceRes.unresolvedMods.length > 0 && (
              <div style={{ marginTop: 8 }}>
                <SurfaceNotice tone="warning">
                  <span className="build-btn-icon">
                    <AlertTriangleIcon size={13} />
                    <span>
                      {priceRes.unresolvedMods.length} mod(s) não encontrado(s) no catálogo oficial da GGG e ignorado(s) na busca.
                    </span>
                  </span>
                </SurfaceNotice>
              </div>
            )}

            {priceRes.medianPrice ? (
              <div className="row" style={{ marginTop: 10, gap: 8 }}>
                <StatusPill tone="positive" size="md">
                  <CurrencyAmount
                    prefix="Mediana:"
                    amount={priceRes.medianPrice.amount}
                    currency={priceRes.medianPrice.currency}
                  />
                </StatusPill>
                {priceRes.minPrice && (
                  <StatusPill tone="neutral" size="md">
                    <CurrencyAmount
                      prefix="Mínimo:"
                      amount={priceRes.minPrice.amount}
                      currency={priceRes.minPrice.currency}
                    />
                  </StatusPill>
                )}
              </div>
            ) : (
              <p className="muted" style={{ marginTop: 8 }}>
                {priceRes.note ?? "Nenhum preço encontrado."}
              </p>
            )}

            {priceRes.listings && priceRes.listings.length > 0 && (
              <div className="pc-listings-table">
                <div className="pc-listing-row pc-listing-head">
                  <span>Preço</span>
                  <span>Item</span>
                  <span>Conta</span>
                  <span>Listado</span>
                </div>
                {priceRes.listings.map((l, i) => (
                  <div className="pc-listing-row" key={i}>
                    <span>
                      <CurrencyAmount amount={l.priceAmount} currency={l.priceCurrency} size={14} />
                    </span>
                    <span>
                      {l.itemName}
                      {l.itemLevel ? <span className="pc-listing-meta"> · iLvl {l.itemLevel}</span> : null}
                      {l.corrupted ? <span className="pc-listing-meta"> · Corrompido</span> : null}
                    </span>
                    <span className="pc-listing-meta">{l.accountName ?? "—"}</span>
                    <span className="pc-listing-meta">{formatListingAge(l.indexedAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </TuffInset>
        )}
      </TuffPanel>
    </TuffShell>
  );
}
