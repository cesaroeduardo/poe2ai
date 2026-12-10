import React, { useEffect, useMemo, useState } from "react";
import { SurfaceNotice } from "./SurfaceNotice";
import { EmptyState } from "./EmptyState";
import { TuffSelect } from "./FormControls";
import campaignBonusesData from "../vendor/guia/campaign-bonuses.json";
import campaignGuideData from "../vendor/guia/guide.json";
import { compareItemForUpgrade, SLOT_LABELS_PT } from "../shared/pob2-compare";
import { RegexOverlay } from "./RegexOverlay";
import { BuildOverlay } from "./BuildOverlay";
import { COMPANION_SLOTS, type CompanionSlot, type CompanionSnapshot, type PriceCheckResponse } from "../shared/types";
import { CurrencyAmount } from "./CurrencyIcon";
import { StatusPill } from "./StatusPill";
import { playUiSound, setSoundsEnabled } from "./ui-sounds";

export type OverlayMode = "hud" | "regex" | "item-tip" | "build";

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

export function HudOverlay({
  snapshot,
  onPreviewDrag,
  previewOpacity
}: {
  snapshot: CompanionSnapshot;
  onPreviewDrag?: React.PointerEventHandler<HTMLDivElement>;
  previewOpacity?: number;
}) {
  const { sessionStats, lastArea, settings } = snapshot;
  const unlocked = !settings.overlayLocked;
  const zoneSec = sessionStats.currentZoneSec ?? 0;
  const areaLabel = lastArea?.namePt || lastArea?.nameEn || sessionStats.currentAreaName || "Aguardando área...";
  const scale = onPreviewDrag ? 1 : settings.overlayScale ?? 1;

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
        opacity: previewOpacity ?? settings.overlayOpacity ?? 0.92,
        transform: scale !== 1 ? `scale(${scale})` : undefined,
        transformOrigin: "top left",
        width: scale !== 1 ? `${Math.round(100 / scale)}%` : undefined
      }}
    >
      {/* Top Drag Bar (always draggable even with click-through enabled!) */}
      <div
        className={`ov-hud-dragbar${onPreviewDrag ? " stg-ov-hud-drag" : ""}`}
        title="Arraste aqui para mover o overlay"
        onPointerDown={onPreviewDrag}
      >
        <div className="ov-hud-drag-left">
          <span className="ov-hud-grip" aria-hidden="true">
            ⋮⋮
          </span>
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
                <StatusPill
                  key={rw}
                  tone="brand"
                  size="sm"
                  className="ov-hud-reward"
                  icon={
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                      <path d="m12 2 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z" />
                    </svg>
                  }
                >
                  {rw}
                </StatusPill>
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

function ItemTipOverlay({ snapshot }: { snapshot: CompanionSnapshot }) {
  const { lastWaystoneCheck, lastItem, equippedGear, importedBuild, activeCharacter, settings } = snapshot;
  const [pcLoading, setPcLoading] = useState(false);
  const [pcResult, setPcResult] = useState<PriceCheckResponse | null>(null);
  const [slotChoice, setSlotChoice] = useState<CompanionSlot | "">("");
  const [registerMsg, setRegisterMsg] = useState<{ text: string; ok: boolean } | null>(null);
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
      setRegisterMsg({ text: res.error ?? "Erro ao registrar no slot.", ok: false });
      return;
    }
    playUiSound("success");
    setRegisterMsg({ text: `Registrado em ${SLOT_LABELS_PT[effectiveSlot]}!`, ok: true });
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
            : "Comparador de Build"}
        </span>
        <div className="row" style={{ gap: 4 }}>
          {!isWaystone && lastItem && (
            <>
              <button
                type="button"
                className={`ov-icon-pill ${tipTab === "compare" ? "active" : ""}`}
                title="Ver no Comparador de Build"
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
            <SurfaceNotice key={m.id} tone="error" compact>
              <strong>{m.labelPt}</strong> — {m.reasonPt}
            </SurfaceNotice>
          ))}
          {lastWaystoneCheck.cautionMods.map((m) => (
            <SurfaceNotice key={m.id} tone="warning" compact>
              <strong>{m.labelPt}</strong> — {m.reasonPt}
            </SurfaceNotice>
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
            title="Abrir Comparador de Build"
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
                      Build ({comparison.pobTarget.targetName})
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
                      Slot alvo mapeado na build ({comparison.pobTarget.buildName}).
                    </div>
                  )}
                </div>
              ) : (
                <div className="muted" style={{ fontSize: 11, padding: "4px 2px" }}>
                  {importedBuild
                    ? `Sem item alvo para ${effectiveSlot ? SLOT_LABELS_PT[effectiveSlot] : "este slot"} na build atual.`
                    : "Dica: importe um código ou link da build na aba Build para ver % de match."}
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
            <TuffSelect
              aria-label="Slot do equipamento"
              className="tuff-field-sm"
              style={{ width: 122 }}
              value={effectiveSlot ?? ""}
              onChange={(e) => setSlotChoice(e.target.value as CompanionSlot)}
            >
              {!effectiveSlot && <option value="">Slot...</option>}
              {COMPANION_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {SLOT_LABELS_PT[s]}
                </option>
              ))}
            </TuffSelect>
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
            <SurfaceNotice tone={registerMsg.ok ? "success" : "error"} compact live>
              {registerMsg.text}
            </SurfaceNotice>
          )}

          {pcResult && (
            <SurfaceNotice tone={pcResult.ok ? "info" : "error"} compact live>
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
            </SurfaceNotice>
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
        <EmptyState compact title="Nenhum item copiado" description="Use Ctrl+Alt+C no jogo pra comparar ou registrar um item."/>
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
  if (mode === "build") return <BuildOverlay snapshot={snapshot} />;
  return <ItemTipOverlay snapshot={snapshot} />;
}
