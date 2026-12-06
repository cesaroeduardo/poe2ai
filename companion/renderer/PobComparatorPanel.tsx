import React, { useMemo } from "react";
import { EmptyState } from "./EmptyState";
import { compareItemForUpgrade, SLOT_LABELS_PT } from "../shared/pob2-compare";
import type {
  CompanionCopiedItem,
  CompanionEquippedGear,
  CompanionSlot,
  ImportedDotBuild
} from "../shared/types";
import { KeyCombo } from "./KeyHint";
import { TuffPanel, TuffShell, TuffShellHeader } from "./Surface";

export function BuildComparatorPanel({
  lastItem,
  equippedGear,
  importedBuild
}: {
  lastItem: CompanionCopiedItem | null;
  equippedGear: Partial<Record<CompanionSlot, CompanionEquippedGear>>;
  importedBuild: ImportedDotBuild | null;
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
      {/* Comparator */}
      <TuffShell>
        <TuffShellHeader
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2L2 7l10 5 10-5-10-5z" />
              <path d="M2 17l10 5 10-5" />
              <path d="M2 12l10 5 10-5" />
            </svg>
          }
          title="Comparador de Build"
          subtitle={importedBuild ? "Comparação com a build do personagem ativo" : "Importe uma build abaixo para comparar com os itens recomendados"}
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
                  <span className="badge ok">{comparison.pobTarget.matchPercent}% de match com a build</span>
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
            <EmptyState compact title="Nenhum item para comparar" description={<>Copie um item no jogo com <KeyCombo keys="Ctrl+Alt+C" size="xs" /> ou use <strong>Ver no Comparador de Build</strong> no overlay.</>}/>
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
                <EmptyState compact title="Nenhum item neste slot" description="Registre pelo overlay ou no Inventário."/>
              )}
            </TuffPanel>
          </TuffShell>

          {/* Col 3: Build Target Slot */}
          <TuffShell>
            <TuffShellHeader
              title="Alvo da Build"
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
                      Sem mods explícitos listados para este slot na build.
                    </p>
                  )}
                </>
              ) : (
                <EmptyState compact title={importedBuild ? "Sem item alvo neste slot" : "Nenhuma build importada"}
                  description={importedBuild ? "Escolha um slot com item definido na build." : "Importe um código da build ou link pobb.in para comparar."}/>
              )}
            </TuffPanel>
          </TuffShell>
        </div>
      )}
    </div>
  );
}
