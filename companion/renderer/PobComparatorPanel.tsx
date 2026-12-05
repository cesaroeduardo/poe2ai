import React, { useMemo, useState } from "react";
import { compareItemForUpgrade, SLOT_LABELS_PT } from "../shared/pob2-compare";
import {
  COMPANION_SLOTS,
  type CompanionCopiedItem,
  type CompanionEquippedGear,
  type CompanionSlot,
  type ImportedDotBuild
} from "../shared/types";
import { playUiSound } from "./ui-sounds";

export function PobComparatorPanel({
  lastItem,
  equippedGear,
  importedBuild,
  hasActiveCharacter,
  onOpenImportModal,
  onNotify
}: {
  lastItem: CompanionCopiedItem | null;
  equippedGear: Partial<Record<CompanionSlot, CompanionEquippedGear>>;
  importedBuild: ImportedDotBuild | null;
  hasActiveCharacter: boolean;
  onOpenImportModal: () => void;
  onNotify: (text: string, type: "info" | "err") => void;
}) {
  const [slotOverride, setSlotOverride] = useState<CompanionSlot | "">("");

  const comparison = useMemo(() => {
    if (!lastItem) return null;
    return compareItemForUpgrade(
      lastItem,
      equippedGear,
      importedBuild,
      slotOverride ? (slotOverride as CompanionSlot) : null
    );
  }, [lastItem, equippedGear, importedBuild, slotOverride]);

  const effectiveSlot: CompanionSlot | null =
    (slotOverride ? (slotOverride as CompanionSlot) : null) ?? comparison?.detectedSlot ?? null;

  const equippedInSlot = effectiveSlot ? equippedGear[effectiveSlot] ?? null : null;
  const targetSpec = effectiveSlot && importedBuild?.targetSlots ? importedBuild.targetSlots[effectiveSlot] ?? null : null;

  async function handleRegisterSlot() {
    if (!effectiveSlot) return;
    const res = await window.luminarch.assignLastItemSlot(effectiveSlot);
    if (!res.ok) {
      playUiSound("error");
      onNotify(res.error ?? "Não foi possível registrar o item no slot.", "err");
      return;
    }
    playUiSound("success");
    onNotify(`Item registrado em ${SLOT_LABELS_PT[effectiveSlot]} e enfileirado para o MCP!`, "info");
  }

  return (
    <div style={{ display: "grid", gap: 14 }}>
      {/* Build PoB2 Header */}
      <section className="card">
        <div className="card-head" style={{ marginBottom: 8 }}>
          <div>
            <h2 className="card-title">Comparador PoB2</h2>
            <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
              {importedBuild ? (
                <>
                  Build ativa: <strong style={{ color: "var(--text-primary)" }}>{importedBuild.name}</strong>
                  {importedBuild.className ? ` · ${importedBuild.className}` : ""}
                  {importedBuild.ascendancy ? ` (${importedBuild.ascendancy})` : ""}
                  {importedBuild.level ? ` · Nv ${importedBuild.level}` : ""} ·{" "}
                  {Object.keys(importedBuild.targetSlots).length} slot(s) mapeados
                </>
              ) : (
                "Nenhuma build PoB2 importada ainda. Cole um código do Path of Building 2 ou link pobb.in."
              )}
            </div>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="btn primary" onClick={onOpenImportModal}>
              {importedBuild ? "Trocar PoB2" : "Importar PoB2"}
            </button>
            {importedBuild && (
              <button
                type="button"
                className="btn"
                onClick={() => void window.luminarch.clearImportedBuild()}
              >
                Remover
              </button>
            )}
          </div>
        </div>

        {/* Verdict & Slot Bar */}
        {lastItem && comparison ? (
          <div className="status-row" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div className="row" style={{ gap: 8 }}>
              <span
                className={`badge ${
                  comparison.verdict === "upgrade"
                    ? "ok"
                    : comparison.verdict === "downgrade"
                      ? "err"
                      : "warn"
                }`}
              >
                {comparison.verdictLabel}
              </span>
              {comparison.pobTarget && (
                <span className="badge ok">
                  PoB2: {comparison.pobTarget.matchPercent}% match
                </span>
              )}
              {comparison.scoreDelta !== 0 && (
                <span className={`mono ${comparison.scoreDelta > 0 ? "ov-pos" : "ov-neg"}`} style={{ fontSize: 12 }}>
                  Score {comparison.scoreDelta > 0 ? "+" : ""}
                  {comparison.scoreDelta}
                </span>
              )}
            </div>

            <div className="row" style={{ gap: 6 }}>
              <select
                className="select"
                value={effectiveSlot ?? ""}
                onChange={(e) => setSlotOverride(e.target.value as CompanionSlot)}
              >
                {!effectiveSlot && <option value="">Selecionar slot...</option>}
                {COMPANION_SLOTS.map((s) => (
                  <option key={s} value={s}>
                    {SLOT_LABELS_PT[s]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn primary"
                disabled={!effectiveSlot || !hasActiveCharacter}
                onClick={() => void handleRegisterSlot()}
              >
                {effectiveSlot ? `Registrar em ${SLOT_LABELS_PT[effectiveSlot]}` : "Registrar slot"}
              </button>
            </div>
          </div>
        ) : (
          <div className="alert info" style={{ marginTop: 4 }}>
            Copie qualquer item no Path of Exile 2 com <strong>Ctrl+Alt+C</strong> (ou clique em <strong>Ver upgrade no PoB2</strong> no overlay) para comparar lado a lado aqui.
          </div>
        )}
      </section>

      {/* 3-Column Comparison Grid */}
      {lastItem && comparison && (
        <div className="pob-compare-grid">
          {/* Col 1: Candidate Item */}
          <section className="card">
            <div className="card-head" style={{ marginBottom: 8 }}>
              <h3 className="card-title">Item Copiado (Candidato)</h3>
              <span className="badge">{lastItem.rarity}</span>
            </div>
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
              style={{ fontSize: 14 }}
            >
              {lastItem.name || lastItem.base}
            </strong>
            <div className="muted" style={{ fontSize: 11.5, marginBottom: 10 }}>
              {lastItem.base}
              {lastItem.itemLevel ? ` · iLvl ${lastItem.itemLevel}` : ""}
              {lastItem.corrupted ? " · CORROMPIDO" : ""}
            </div>
            <div className="ov-tip-mods">
              {lastItem.modDetails.length > 0 ? (
                lastItem.modDetails.map((m, idx) => (
                  <div key={idx} className="ov-tip-mod-line">
                    {m.text}
                  </div>
                ))
              ) : (
                <div className="muted" style={{ fontSize: 11.5 }}>
                  Sem mods explícitos detectados.
                </div>
              )}
            </div>
          </section>

          {/* Col 2: Equipped + Deltas */}
          <section className="card">
            <div className="card-head" style={{ marginBottom: 8 }}>
              <h3 className="card-title">
                Equipado ({effectiveSlot ? SLOT_LABELS_PT[effectiveSlot] : "—"})
              </h3>
            </div>
            {equippedInSlot ? (
              <>
                <strong style={{ fontSize: 14 }}>{equippedInSlot.name || equippedInSlot.base}</strong>
                <div className="muted" style={{ fontSize: 11.5, marginBottom: 10 }}>
                  {equippedInSlot.base}
                  {equippedInSlot.itemLevel ? ` · iLvl ${equippedInSlot.itemLevel}` : ""}
                </div>
                {comparison.deltas.length > 0 && (
                  <div className="ov-compare-box" style={{ marginBottom: 10 }}>
                    <div className="status-label" style={{ marginBottom: 4 }}>
                      Diferença se equipar o candidato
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
                <div className="ov-tip-mods">
                  {equippedInSlot.modDetails.map((m, idx) => (
                    <div key={idx} className="ov-tip-mod-line" style={{ opacity: 0.85 }}>
                      {m.text}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="muted" style={{ margin: 0, fontSize: 12 }}>
                Nenhum item registrado neste slot ainda. Use o botão <strong>Registrar em {effectiveSlot ? SLOT_LABELS_PT[effectiveSlot] : "Slot"}</strong> acima para salvar.
              </p>
            )}
          </section>

          {/* Col 3: PoB2 Target Slot */}
          <section className="card">
            <div className="card-head" style={{ marginBottom: 8 }}>
              <h3 className="card-title">Alvo do PoB2</h3>
              {comparison.pobTarget && (
                <span className="badge ok">{comparison.pobTarget.matchPercent}%</span>
              )}
            </div>
            {targetSpec ? (
              <>
                <strong style={{ fontSize: 14, color: "var(--gold-bright)" }}>{targetSpec.name}</strong>
                {targetSpec.base && (
                  <div className="muted" style={{ fontSize: 11.5, marginBottom: 10 }}>
                    {targetSpec.base}
                  </div>
                )}
                {comparison.pobTarget && comparison.pobTarget.checks.length > 0 ? (
                  <div className="ov-compare-box" style={{ display: "grid", gap: 4 }}>
                    {comparison.pobTarget.checks.map((c, idx) => (
                      <div key={idx} className={`ov-pob-check ${c.matched ? "ok" : "miss"}`}>
                        <span>{c.matched ? "✓" : "✗"}</span>
                        <span>{c.text}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted" style={{ fontSize: 12, margin: 0 }}>
                    Sem mods explícitos listados para este slot no PoB2.
                  </p>
                )}
              </>
            ) : (
              <p className="muted" style={{ margin: 0, fontSize: 12 }}>
                {importedBuild
                  ? `A build "${importedBuild.name}" não possui item alvo definido para ${effectiveSlot ? SLOT_LABELS_PT[effectiveSlot] : "este slot"}.`
                  : "Importe um código PoB2 ou link pobb.in para ver os mods ideais da sua build."}
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
