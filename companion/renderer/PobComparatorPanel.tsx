import React, { useMemo } from "react";
import { compareItemForUpgrade, SLOT_LABELS_PT } from "../shared/pob2-compare";
import type {
  CompanionCopiedItem,
  CompanionEquippedGear,
  CompanionSlot,
  ImportedDotBuild
} from "../shared/types";
import { KeyCombo } from "./KeyHint";
import { TuffPanel, TuffShell, TuffShellHeader } from "./Surface";

export function PobComparatorPanel({
  lastItem,
  equippedGear,
  importedBuild,
  onOpenImportModal
}: {
  lastItem: CompanionCopiedItem | null;
  equippedGear: Partial<Record<CompanionSlot, CompanionEquippedGear>>;
  importedBuild: ImportedDotBuild | null;
  onOpenImportModal: () => void;
}) {
  const comparison = useMemo(() => {
    if (!lastItem) return null;
    return compareItemForUpgrade(lastItem, equippedGear, importedBuild);
  }, [lastItem, equippedGear, importedBuild]);

  const effectiveSlot: CompanionSlot | null = comparison?.detectedSlot ?? null;
  const equippedInSlot = effectiveSlot ? equippedGear[effectiveSlot] ?? null : null;
  const targetSpec =
    effectiveSlot && importedBuild?.targetSlots ? importedBuild.targetSlots[effectiveSlot] ?? null : null;

  return (
    <div style={{ display: "grid", gap: 14 }}>
      {/* Build PoB2 Header */}
      <TuffShell>
        <TuffShellHeader
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2L2 7l10 5 10-5-10-5z" />
              <path d="M2 17l10 5 10-5" />
              <path d="M2 12l10 5 10-5" />
            </svg>
          }
          title="Comparador PoB2"
          subtitle={
            importedBuild
              ? `${importedBuild.name}${importedBuild.className ? ` · ${importedBuild.className}` : ""}${
                  importedBuild.ascendancy ? ` (${importedBuild.ascendancy})` : ""
                }${importedBuild.level ? ` · Nv ${importedBuild.level}` : ""} · ${
                  Object.keys(importedBuild.targetSlots).length
                } slot(s)`
              : "Importe um código do Path of Building 2 ou link pobb.in"
          }
          aside={
            <>
              <button type="button" className="btn primary" onClick={onOpenImportModal}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                <span>{importedBuild ? "Trocar PoB2" : "Importar PoB2"}</span>
              </button>
              {importedBuild && (
                <button
                  type="button"
                  className="btn danger"
                  onClick={() => void window.luminarch.clearImportedBuild()}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  </svg>
                  <span>Remover</span>
                </button>
              )}
            </>
          }
        />
        <TuffPanel>
          {lastItem && comparison ? (
            <div
              className="status-row"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                flexWrap: "wrap"
              }}
            >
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
                {effectiveSlot && <span className="badge">{SLOT_LABELS_PT[effectiveSlot]}</span>}
                {comparison.pobTarget && (
                  <span className="badge ok">PoB2: {comparison.pobTarget.matchPercent}% match</span>
                )}
                {comparison.scoreDelta !== 0 && (
                  <span
                    className={`mono ${comparison.scoreDelta > 0 ? "ov-pos" : "ov-neg"}`}
                    style={{ fontSize: 12 }}
                  >
                    Score {comparison.scoreDelta > 0 ? "+" : ""}
                    {comparison.scoreDelta}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="alert info" style={{ marginTop: 0, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 5 }}>
              <span>Copie qualquer item no Path of Exile 2 com</span>
              <KeyCombo keys="Ctrl+Alt+C" size="xs" />
              <span>(ou clique em <strong>Ver upgrade no PoB2</strong> no overlay) para comparar lado a lado aqui.</span>
            </div>
          )}
        </TuffPanel>
      </TuffShell>

      {/* 3-Column Comparison Grid */}
      {lastItem && comparison && (
        <div className="pob-compare-grid">
          {/* Col 1: Candidate Item */}
          <TuffShell>
            <TuffShellHeader
              title="Item Copiado"
              subtitle="Candidato do clipboard"
              aside={<span className="badge">{lastItem.rarity}</span>}
            />
            <TuffPanel>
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
            </TuffPanel>
          </TuffShell>

          {/* Col 2: Equipped + Deltas */}
          <TuffShell>
            <TuffShellHeader
              title="Equipado"
              subtitle={effectiveSlot ? SLOT_LABELS_PT[effectiveSlot] : "Slot não detectado"}
            />
            <TuffPanel>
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
                  Nenhum item registrado neste slot ainda. Registre pelo overlay ou no Inventário.
                </p>
              )}
            </TuffPanel>
          </TuffShell>

          {/* Col 3: PoB2 Target Slot */}
          <TuffShell>
            <TuffShellHeader
              title="Alvo do PoB2"
              subtitle={importedBuild ? importedBuild.name : "Sem build alvo"}
              aside={
                comparison.pobTarget ? (
                  <span className="badge ok">{comparison.pobTarget.matchPercent}%</span>
                ) : undefined
              }
            />
            <TuffPanel>
              {targetSpec ? (
                <>
                  <strong style={{ fontSize: 14, color: "#ffffff" }}>{targetSpec.name}</strong>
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
                    ? `A build "${importedBuild.name}" não possui item alvo definido para ${
                        effectiveSlot ? SLOT_LABELS_PT[effectiveSlot] : "este slot"
                      }.`
                    : "Importe um código PoB2 ou link pobb.in para ver os mods ideais da sua build."}
                </p>
              )}
            </TuffPanel>
          </TuffShell>
        </div>
      )}
    </div>
  );
}
