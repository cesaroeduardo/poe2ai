import React, { useEffect, useMemo, useRef, useState } from "react";
import campaignBonusesData from "../vendor/guia/campaign-bonuses.json";
import campaignGuideData from "../vendor/guia/guide.json";
import { compareItemForUpgrade, SLOT_LABELS_PT } from "../shared/pob2-compare";
import { POE2_REGEX_PRESETS } from "../shared/poe2-tools";
import { COMPANION_SLOTS, type CompanionSlot, type CompanionSnapshot, type PriceCheckResponse } from "../shared/types";
import { CurrencyAmount } from "./CurrencyIcon";
import { playUiSound, setSoundsEnabled } from "./ui-sounds";

export type OverlayMode = "hud" | "regex" | "item-tip";

function formatClockSec(sec: number): string {
  const totalSec = Math.max(0, Math.floor(sec));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

type CampaignStep = {
  id: string;
  area: string;
  kind?: string;
  title: string;
  notes?: string[];
  rewards?: Array<{ quest?: string; items?: string; from?: string }>;
};

type CampaignBonus = {
  act: number;
  cat: string;
  title: string;
  where: string;
  area: string;
  how: string;
};

const GUIDE_BY_AREA = new Map<string, CampaignStep[]>();
for (const act of (campaignGuideData as { acts?: Array<{ steps?: CampaignStep[] }> }).acts ?? []) {
  for (const step of act.steps ?? []) {
    if (!step.area) continue;
    const list = GUIDE_BY_AREA.get(step.area) ?? [];
    list.push(step);
    GUIDE_BY_AREA.set(step.area, list);
  }
}

const BONUS_BY_AREA = new Map<string, CampaignBonus[]>();
for (const b of (campaignBonusesData as { bonuses?: CampaignBonus[] }).bonuses ?? []) {
  if (!b.area) continue;
  const list = BONUS_BY_AREA.get(b.area) ?? [];
  list.push(b);
  BONUS_BY_AREA.set(b.area, list);
}

function HudOverlay({ snapshot }: { snapshot: CompanionSnapshot }) {
  const { sessionStats, lastArea, settings } = snapshot;
  const unlocked = !settings.overlayLocked;
  const zoneSec = sessionStats.currentZoneSec ?? 0;
  const areaLabel = lastArea?.namePt || lastArea?.nameEn || sessionStats.currentAreaName || "Aguardando área...";
  const scale = settings.overlayScale ?? 1;

  const areaSteps = lastArea?.areaId ? GUIDE_BY_AREA.get(lastArea.areaId) ?? [] : [];
  const areaBonuses = lastArea?.areaId ? BONUS_BY_AREA.get(lastArea.areaId) ?? [] : [];
  const primaryStep = areaSteps[0] ?? null;
  const isCampaignMode = Boolean(lastArea?.act != null && (primaryStep || areaBonuses.length > 0));

  const rewardLabels: string[] = [];
  for (const b of areaBonuses) {
    if (!rewardLabels.includes(b.title)) rewardLabels.push(b.title);
  }
  for (const r of primaryStep?.rewards ?? []) {
    if (r.items && !rewardLabels.includes(r.items)) rewardLabels.push(r.items);
  }

  return (
    <div
      className={`ov-hud-card ${unlocked ? "unlocked" : ""}`}
      style={{
        opacity: settings.overlayOpacity ?? 0.92,
        transform: scale !== 1 ? `scale(${scale})` : undefined,
        transformOrigin: "top left",
        width: scale !== 1 ? `${Math.round(100 / scale)}%` : undefined
      }}
    >
      {/* Top Drag Bar (always draggable even with click-through enabled!) */}
      <div className="ov-hud-dragbar" title="Arraste aqui para mover o overlay">
        <div className="ov-hud-drag-left">
          <span className="ov-hud-grip" aria-hidden="true">
            ⋮⋮
          </span>
          <span className="ov-hud-dot" />
          <span className="ov-hud-area-name">{areaLabel}</span>
          <span className="ov-hud-pill">
            {lastArea?.act ? `Ato ${lastArea.act}` : sessionStats.inMap ? "Mapa" : "Hideout"}
            {lastArea?.areaLevel ? ` · Nv ${lastArea.areaLevel}` : ""}
          </span>
        </div>
        <span className="ov-hud-clock mono">{formatClockSec(zoneSec)}</span>
      </div>

      {/* Body: Campaign Objective + Permanent Rewards OR Endgame Map Stats */}
      {isCampaignMode ? (
        <div className="ov-hud-campaign">
          {primaryStep && (
            <div className="ov-hud-step">
              <span className="ov-hud-step-title">{primaryStep.title}</span>
              {primaryStep.notes?.[0] && (
                <div className="ov-hud-step-note">{primaryStep.notes[0]}</div>
              )}
            </div>
          )}
          {rewardLabels.length > 0 && (
            <div className="ov-hud-rewards">
              {rewardLabels.slice(0, 2).map((rw) => (
                <span key={rw} className="ov-hud-reward-badge">
                  ★ {rw}
                </span>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="ov-hud-endgame">
          <div className="ov-hud-stat">
            <span className="ov-hud-stat-lbl">Mapas</span>
            <span className="ov-hud-stat-val mono">{sessionStats.mapsCompleted}</span>
          </div>
          <div className="ov-hud-stat">
            <span className="ov-hud-stat-lbl">Média</span>
            <span className="ov-hud-stat-val mono">
              {sessionStats.avgMapSec != null ? formatClockSec(sessionStats.avgMapSec) : "--:--"}
            </span>
          </div>
          <div className="ov-hud-stat">
            <span className="ov-hud-stat-lbl">Mapas/h</span>
            <span className="ov-hud-stat-val mono">
              {sessionStats.mapsPerHour != null ? sessionStats.mapsPerHour.toFixed(1) : "—"}
            </span>
          </div>
          <div className="ov-hud-stat">
            <span className="ov-hud-stat-lbl">Mortes</span>
            <span className={`ov-hud-stat-val mono ${sessionStats.totalDeaths > 0 ? "err" : ""}`}>
              {sessionStats.totalDeaths}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function RegexOverlay({ snapshot }: { snapshot: CompanionSnapshot }) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lang: "en" | "pt" = snapshot.settings.gameLang === "pt" ? "pt" : "en";

  const favIds = useMemo<string[]>(() => {
    try {
      const raw = localStorage.getItem("luminarch_regex_favs");
      return raw ? (JSON.parse(raw) as string[]) : ["boots-ms", "waystone-safe"];
    } catch {
      return ["boots-ms", "waystone-safe"];
    }
  }, []);

  const customSaved = useMemo<Array<{ id: string; namePt: string; descPt: string; regex: string }>>(() => {
    try {
      const raw = localStorage.getItem("luminarch_regex_custom");
      return raw ? (JSON.parse(raw) as Array<{ id: string; namePt: string; descPt: string; regex: string }>) : [];
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        void window.luminarch.hideOverlay("regex");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const entries = useMemo(() => {
    const list = [
      ...customSaved.map((c) => ({
        id: c.id,
        namePt: c.namePt,
        descPt: c.descPt || "Regex salva",
        value: c.regex,
        isFav: favIds.includes(c.id)
      })),
      ...POE2_REGEX_PRESETS.map((p) => ({
        id: p.id,
        namePt: p.namePt,
        descPt: p.descPt,
        value: lang === "pt" ? p.pt : p.en,
        isFav: favIds.includes(p.id)
      }))
    ];
    list.sort((a, b) => Number(b.isFav) - Number(a.isFav));
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (e) =>
        e.namePt.toLowerCase().includes(q) ||
        e.descPt.toLowerCase().includes(q) ||
        e.value.toLowerCase().includes(q)
    );
  }, [customSaved, favIds, lang, query]);

  async function pick(value: string) {
    await window.luminarch.copyText(value);
    playUiSound("success");
    await window.luminarch.hideOverlay("regex");
  }

  return (
    <div className="ov-popup" style={{ opacity: snapshot.settings.overlayOpacity ?? 0.95 }}>
      <div className="ov-popup-head">
        <span className="ov-popup-title">Quick-Regex · Alt+R</span>
        <span className="muted" style={{ fontSize: 10.5 }}>
          Clique copia · Ctrl+V no jogo
        </span>
        <button
          type="button"
          className="ov-close-btn"
          onClick={() => void window.luminarch.hideOverlay("regex")}
        >
          ×
        </button>
      </div>

      <input
        ref={inputRef}
        className="input"
        style={{ width: "100%", padding: "7px 10px", fontSize: 12.5, marginBottom: 8 }}
        placeholder="Buscar regex (Enter copia a primeira)..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && entries[0]) {
            void pick(entries[0].value);
          }
        }}
      />

      <div className="ov-regex-list">
        {entries.slice(0, 12).map((e) => (
          <button
            key={e.id}
            type="button"
            className="ov-regex-row"
            onClick={() => void pick(e.value)}
          >
            <div className="ov-regex-row-top">
              <span>
                {e.isFav ? <span style={{ color: "#f5b963", marginRight: 5 }}>★</span> : null}
                <strong>{e.namePt}</strong>
              </span>
              <span className="ov-copy-pill">Copiar</span>
            </div>
            <div className="mono muted ov-regex-code">{e.value}</div>
          </button>
        ))}
        {entries.length === 0 && (
          <div className="muted" style={{ padding: 14, fontSize: 12 }}>
            Nenhuma regex encontrada.
          </div>
        )}
      </div>
    </div>
  );
}

function ItemTipOverlay({ snapshot }: { snapshot: CompanionSnapshot }) {
  const { lastWaystoneCheck, lastItem, equippedGear, importedBuild, activeCharacter, settings } = snapshot;
  const [pcLoading, setPcLoading] = useState(false);
  const [pcResult, setPcResult] = useState<PriceCheckResponse | null>(null);
  const [slotChoice, setSlotChoice] = useState<CompanionSlot | "">("");
  const [registerMsg, setRegisterMsg] = useState<string | null>(null);
  const [tipTab, setTipTab] = useState<"compare" | "mods">("compare");

  const comparison = useMemo(() => {
    if (!lastItem) return null;
    return compareItemForUpgrade(
      lastItem,
      equippedGear,
      importedBuild,
      slotChoice ? (slotChoice as CompanionSlot) : null
    );
  }, [lastItem, equippedGear, importedBuild, slotChoice]);

  useEffect(() => {
    setPcResult(null);
    setRegisterMsg(null);
    setSlotChoice("");
  }, [lastItem?.capturedAt]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        void window.luminarch.hideOverlay("item-tip");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const effectiveSlot: CompanionSlot | null =
    (slotChoice ? (slotChoice as CompanionSlot) : null) ?? comparison?.detectedSlot ?? null;

  async function runQuickPriceCheck() {
    if (!lastItem) return;
    setPcLoading(true);
    const res = await window.luminarch.priceCheck({
      name: lastItem.name || undefined,
      baseType: lastItem.base || undefined,
      rarity: lastItem.rarity,
      itemLevel: lastItem.itemLevel,
      corrupted: lastItem.corrupted
    });
    setPcLoading(false);
    setPcResult(res);
  }

  async function handleRegisterSlot() {
    if (!effectiveSlot) return;
    const res = await window.luminarch.assignLastItemSlot(effectiveSlot);
    if (!res.ok) {
      playUiSound("error");
      setRegisterMsg(res.error ?? "Erro ao registrar no slot.");
      return;
    }
    playUiSound("success");
    setRegisterMsg(`Registrado em ${SLOT_LABELS_PT[effectiveSlot]}!`);
  }

  const isWaystone = Boolean(lastWaystoneCheck?.isWaystone);

  return (
    <div
      className="ov-popup ov-tip"
      style={{ opacity: settings.overlayOpacity ?? 0.95 }}
      onMouseEnter={() => void window.luminarch.setItemTipPinned(true)}
      onMouseLeave={() => void window.luminarch.setItemTipPinned(false)}
    >
      <div className="ov-popup-head">
        <span className="ov-popup-title">
          {isWaystone
            ? `Waystone Checker${lastWaystoneCheck?.tier ? ` · T${lastWaystoneCheck.tier}` : ""}`
            : "Comparador PoB2 & Slot"}
        </span>
        <div className="row" style={{ gap: 4 }}>
          {!isWaystone && lastItem && (
            <>
              <button
                type="button"
                className={`ov-icon-pill ${tipTab === "compare" ? "active" : ""}`}
                title="Ver comparação PoB2 e upgrades"
                onClick={() => setTipTab("compare")}
              >
                Upgrades
              </button>
              <button
                type="button"
                className={`ov-icon-pill ${tipTab === "mods" ? "active" : ""}`}
                title="Ver mods do item"
                onClick={() => setTipTab("mods")}
              >
                Mods
              </button>
            </>
          )}
          <button
            type="button"
            className="ov-close-btn"
            onClick={() => void window.luminarch.hideOverlay("item-tip")}
          >
            ×
          </button>
        </div>
      </div>

      {isWaystone && lastWaystoneCheck ? (
        <div style={{ display: "grid", gap: 6 }}>
          <div className="row space-between">
            <span className="muted" style={{ fontSize: 11.5 }}>
              {lastWaystoneCheck.summaryPt}
            </span>
            <span
              className={`badge ${
                lastWaystoneCheck.riskLevel === "danger"
                  ? "err"
                  : lastWaystoneCheck.riskLevel === "caution"
                    ? "warn"
                    : "ok"
              }`}
            >
              {lastWaystoneCheck.riskLevel === "danger"
                ? "Perigosa"
                : lastWaystoneCheck.riskLevel === "caution"
                  ? "Atenção"
                  : "Segura"}
            </span>
          </div>

          {lastWaystoneCheck.dangerMods.map((m) => (
            <div key={m.id} className="alert err" style={{ margin: 0, padding: "6px 8px", fontSize: 11.5 }}>
              <strong>{m.labelPt}</strong> — {m.reasonPt}
            </div>
          ))}
          {lastWaystoneCheck.cautionMods.map((m) => (
            <div key={m.id} className="alert info" style={{ margin: 0, padding: "6px 8px", fontSize: 11.5 }}>
              <strong>{m.labelPt}</strong> — {m.reasonPt}
            </div>
          ))}
          {lastWaystoneCheck.goodMods.length > 0 && (
            <div className="row" style={{ gap: 4, flexWrap: "wrap" }}>
              {lastWaystoneCheck.goodMods.map((m) => (
                <span key={m.id} className="badge ok" style={{ fontSize: 10.5 }}>
                  + {m.labelPt}
                </span>
              ))}
            </div>
          )}
        </div>
      ) : lastItem && comparison ? (
        <div style={{ display: "grid", gap: 8 }}>
          {/* Item Header + Verdict Badge (clickable to open full PoB2 Comparator) */}
          <div
            className="row space-between"
            style={{ alignItems: "flex-start", gap: 6, cursor: "pointer" }}
            title="Clique para abrir o Comparador PoB2 completo"
            onClick={() => void window.luminarch.openPobComparator()}
          >
            <div style={{ minWidth: 0 }}>
              <strong
                className={
                  lastItem.rarity === "Unique"
                    ? "rarity-unique"
                    : lastItem.rarity === "Rare"
                      ? "rarity-rare"
                      : lastItem.rarity === "Magic"
                        ? "rarity-magic"
                        : "rarity-normal"
                }
                style={{ fontSize: 13 }}
              >
                {lastItem.name || lastItem.base}
              </strong>
              <div className="muted" style={{ fontSize: 10.5 }}>
                {lastItem.base && lastItem.base !== lastItem.name ? `${lastItem.base} · ` : ""}
                {lastItem.rarity}
                {lastItem.itemLevel ? ` · iLvl ${lastItem.itemLevel}` : ""}
                {lastItem.corrupted ? " · CORROMPIDO" : ""}
              </div>
            </div>
            <span
              className={`badge ${
                comparison.verdict === "upgrade"
                  ? "ok"
                  : comparison.verdict === "downgrade"
                    ? "err"
                    : "warn"
              }`}
              style={{ flexShrink: 0, fontSize: 10.5 }}
            >
              {comparison.verdictLabel}
            </span>
          </div>

          {tipTab === "compare" ? (
            <div style={{ display: "grid", gap: 7, maxHeight: 220, overflowY: "auto" }}>
              {/* Delta vs Equipped */}
              {comparison.equippedName && comparison.deltas.length > 0 && (
                <div className="ov-compare-box">
                  <div className="muted" style={{ fontSize: 10, marginBottom: 4 }}>
                    vs. Equipado ({comparison.equippedName})
                  </div>
                  <div className="ov-delta-grid">
                    {comparison.deltas.map((d) => (
                      <div key={d.key} className="ov-delta-row">
                        <span className="muted">{d.label}</span>
                        <span className={`mono ${d.delta > 0 ? "ov-pos" : "ov-neg"}`}>
                          {d.delta > 0 ? "+" : ""}
                          {d.delta}
                          {d.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* PoB2 Target Match */}
              {comparison.pobTarget ? (
                <div className="ov-compare-box">
                  <div className="row space-between" style={{ marginBottom: 4 }}>
                    <span className="muted" style={{ fontSize: 10 }}>
                      PoB2 ({comparison.pobTarget.targetName})
                    </span>
                    <span className="mono" style={{ fontSize: 11, color: "var(--gold-bright)", fontWeight: 700 }}>
                      {comparison.pobTarget.matchPercent}% match
                    </span>
                  </div>
                  {comparison.pobTarget.checks.length > 0 ? (
                    <div style={{ display: "grid", gap: 2 }}>
                      {comparison.pobTarget.checks.map((c, idx) => (
                        <div key={idx} className={`ov-pob-check ${c.matched ? "ok" : "miss"}`}>
                          <span>{c.matched ? "✓" : "✗"}</span>
                          <span>{c.text}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="muted" style={{ fontSize: 11 }}>
                      Slot alvo mapeado no PoB2 ({comparison.pobTarget.buildName}).
                    </div>
                  )}
                </div>
              ) : (
                <div className="muted" style={{ fontSize: 11, padding: "4px 2px" }}>
                  {importedBuild
                    ? `Sem item alvo para ${effectiveSlot ? SLOT_LABELS_PT[effectiveSlot] : "este slot"} no PoB2 atual.`
                    : "Dica: importe um código PoB2 ou link pobb.in na aba Geral para ver % de match."}
                </div>
              )}
            </div>
          ) : (
            <div className="ov-tip-mods" style={{ maxHeight: 210, overflowY: "auto" }}>
              {lastItem.modDetails.slice(0, 8).map((m, idx) => (
                <div key={idx} className="ov-tip-mod-line">
                  {m.text}
                </div>
              ))}
            </div>
          )}

          {/* Register to Auto-Detected Slot */}
          <div className="ov-register-bar">
            <select
              className="select"
              style={{ padding: "4px 6px", fontSize: 11, width: 122 }}
              value={effectiveSlot ?? ""}
              onChange={(e) => setSlotChoice(e.target.value as CompanionSlot)}
            >
              {!effectiveSlot && <option value="">Slot...</option>}
              {COMPANION_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {SLOT_LABELS_PT[s]}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn primary"
              style={{ flex: 1, padding: "5px 8px", fontSize: 11 }}
              disabled={!effectiveSlot || !activeCharacter}
              title={activeCharacter ? "Registrar este item no inventário do personagem ativo" : "Selecione um personagem ativo no app"}
              onClick={() => void handleRegisterSlot()}
            >
              {effectiveSlot ? `Registrar em ${SLOT_LABELS_PT[effectiveSlot]}` : "Escolha o slot"}
            </button>
          </div>

          {registerMsg && (
            <div className="alert info" style={{ margin: 0, padding: "5px 8px", fontSize: 11 }}>
              {registerMsg}
            </div>
          )}

          {pcResult && (
            <div className={`alert ${pcResult.ok ? "info" : "err"}`} style={{ margin: 0, padding: "6px 8px", fontSize: 11 }}>
              {pcResult.ok ? (
                <div className="row space-between">
                  <span>
                    Mín:{" "}
                    {pcResult.minPrice ? (
                      <CurrencyAmount amount={pcResult.minPrice.amount} currency={pcResult.minPrice.currency} size={12} />
                    ) : (
                      "—"
                    )}
                  </span>
                  <span>
                    Med:{" "}
                    {pcResult.medianPrice ? (
                      <CurrencyAmount amount={pcResult.medianPrice.amount} currency={pcResult.medianPrice.currency} size={12} />
                    ) : (
                      "—"
                    )}
                  </span>
                </div>
              ) : (
                pcResult.error
              )}
            </div>
          )}

          <div className="row" style={{ gap: 5 }}>
            <button
              type="button"
              className="btn primary"
              style={{ flex: 1, padding: "5px 7px", fontSize: 11 }}
              onClick={() => void window.luminarch.openPobComparator()}
            >
              Ver upgrade
            </button>
            <button
              type="button"
              className="btn"
              style={{ padding: "5px 8px", fontSize: 11 }}
              title="Abrir item no Simulador de Craft"
              onClick={() => void window.luminarch.openCraftWithItem()}
            >
              Craft
            </button>
            <button
              type="button"
              className="btn"
              style={{ padding: "5px 8px", fontSize: 11 }}
              disabled={pcLoading}
              onClick={() => void runQuickPriceCheck()}
            >
              {pcLoading ? "..." : "Price Check"}
            </button>
            {pcResult?.tradeUrl && (
              <button
                type="button"
                className="btn"
                style={{ padding: "5px 7px", fontSize: 11 }}
                onClick={() => void window.luminarch.openExternalUrl(pcResult.tradeUrl!)}
              >
                Trade
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="muted" style={{ fontSize: 12 }}>
          Copie um item ou Waystone no PoE2 com Ctrl+Alt+C para comparar com seu PoB2 ou registrar no inventário.
        </div>
      )}
    </div>
  );
}

export function OverlayRoot({ mode }: { mode: OverlayMode }) {
  const [snapshot, setSnapshot] = useState<CompanionSnapshot | null>(null);

  useEffect(() => {
    let active = true;
    void window.luminarch.getSnapshot().then((s) => {
      if (active) setSnapshot(s);
    });
    const unsub = window.luminarch.onSnapshot((s) => {
      if (active) setSnapshot(s);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    setSoundsEnabled(snapshot?.settings.soundEnabled !== false);
  }, [snapshot?.settings.soundEnabled]);

  if (!snapshot) return null;

  if (mode === "hud") return <HudOverlay snapshot={snapshot} />;
  if (mode === "regex") return <RegexOverlay snapshot={snapshot} />;
  return <ItemTipOverlay snapshot={snapshot} />;
}
