import React, { useEffect, useMemo, useRef, useState } from "react";
import { POE2_CLASSES, findPoe2Class } from "../shared/poe2-classes";
import { createEmptyBuild, type ImportedDotBuild, type TargetSlotSpec } from "../shared/dotbuild";
import type { CompanionEquippedGear, CompanionSlot } from "../shared/types";
import { XIcon } from "./BuildIcons";
import { ClassCrest } from "./ClassCrest";
import { TuffCheckbox, TuffNumberField, TuffSelect, TuffTextField } from "./FormControls";
import { TuffPanel, TuffShell, TuffShellHeader } from "./Surface";
import { DEFAULT_TREE_VERSION } from "../shared/passive-tree-source";

export function gearToTargetSlots(
  gear: Partial<Record<CompanionSlot, CompanionEquippedGear>>
): Partial<Record<CompanionSlot, TargetSlotSpec>> {
  const out: Partial<Record<CompanionSlot, TargetSlotSpec>> = {};
  for (const [slotKey, item] of Object.entries(gear)) {
    if (!item) continue;
    const slot = slotKey as CompanionSlot;
    const keyStats = item.modDetails.map((m) => m.text).filter(Boolean).slice(0, 8);
    const modKinds = item.modDetails
      .slice(0, keyStats.length)
      .map((m) => {
        const k = m.kind.toLowerCase();
        if (k === "implicit" || k === "explicit" || k === "rune" || k === "enchant") return k;
        return "explicit" as const;
      });
    out[slot] = {
      slot,
      name: item.name || item.base || slot,
      base: item.base || undefined,
      keyStats,
      ...(modKinds.length === keyStats.length ? { modKinds } : {})
    };
  }
  return out;
}

export function BuildSetupDialog({
  mode,
  initialBuild,
  defaultClass,
  defaultAscendancy,
  defaultLevel,
  equippedGear,
  onConfirm,
  onClose
}: {
  mode: "create" | "edit";
  initialBuild?: ImportedDotBuild | null;
  defaultClass?: string | null;
  defaultAscendancy?: string | null;
  defaultLevel?: number | null;
  equippedGear: Partial<Record<CompanionSlot, CompanionEquippedGear>>;
  onConfirm: (build: ImportedDotBuild) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const initialClassInfo = findPoe2Class(
    initialBuild?.className ?? initialBuild?.ascendancy ?? defaultClass ?? defaultAscendancy ?? "Ranger"
  ) ?? POE2_CLASSES[3];

  const [classId, setClassId] = useState<string>(initialClassInfo.id);
  const [ascendancy, setAscendancy] = useState<string>(
    initialBuild?.ascendancy ?? defaultAscendancy ?? ""
  );
  const [name, setName] = useState<string>(initialBuild?.name ?? "");
  const [level, setLevel] = useState<number>(initialBuild?.level ?? defaultLevel ?? 1);
  const [levelFromPassives, setLevelFromPassives] = useState<boolean>(
    initialBuild?.levelFromPassives ?? true
  );
  const [treeVersion, setTreeVersion] = useState<string>(initialBuild?.treeVersion ?? DEFAULT_TREE_VERSION);
  const [seedFromGear, setSeedFromGear] = useState<boolean>(false);

  const selectedClass = useMemo(
    () => POE2_CLASSES.find((c) => c.id === classId) ?? POE2_CLASSES[0],
    [classId]
  );

  const equippedCount = useMemo(
    () => Object.values(equippedGear).filter(Boolean).length,
    [equippedGear]
  );

  useEffect(() => {
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
  }, []);

  function handleSelectClass(nextId: string) {
    setClassId(nextId);
    const cls = POE2_CLASSES.find((c) => c.id === nextId);
    if (cls && ascendancy && !cls.ascendancies.includes(ascendancy)) {
      setAscendancy("");
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const clampedLevel = Math.max(1, Math.min(100, Math.round(level || 1)));
    const nextAsc = ascendancy.trim() || null;

    if (mode === "edit" && initialBuild) {
      const specs = (initialBuild.passiveSpecs ?? [{ title: "Principal", version: treeVersion, nodes: [] }]).map(
        (spec, idx) =>
          idx === (initialBuild.activePassiveSpec ?? 0)
            ? { ...spec, version: treeVersion, ascendancyId: nextAsc ?? undefined }
            : spec
      );
      onConfirm({
        ...initialBuild,
        name: name.trim() || initialBuild.name,
        className: selectedClass.nameEn,
        ascendancy: nextAsc,
        level: clampedLevel,
        levelFromPassives,
        treeVersion,
        passiveSpecs: specs,
        updatedAt: new Date().toISOString()
      });
      return;
    }

    const created = createEmptyBuild({
      name: name.trim() || undefined,
      className: selectedClass.nameEn,
      ascendancy: nextAsc,
      level: clampedLevel,
      levelFromPassives,
      treeVersion,
      targetSlots: seedFromGear ? gearToTargetSlots(equippedGear) : {}
    });
    onConfirm(created);
  }

  return (
    <dialog
      ref={dialogRef}
      className="character-build-dialog build-setup-dialog"
      aria-label={mode === "create" ? "Criar nova build" : "Configurar personagem da build"}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <TuffShell>
        <TuffShellHeader
          title={mode === "create" ? "Nova build do PoE 2" : "Personagem da build"}
          subtitle={mode === "create" ? "Escolha a classe, ascendência e versão da árvore" : initialBuild?.name}
          aside={
            <button type="button" className="stg-close-btn" aria-label="Fechar" onClick={onClose}>
              <XIcon size={15} />
            </button>
          }
        />
        <TuffPanel>
          <form className="build-setup-form" onSubmit={handleSubmit}>
            <div className="build-setup-field">
              <label className="build-setup-label" htmlFor="build-setup-name">
                Nome da build
              </label>
              <TuffTextField
                id="build-setup-name"
                placeholder={`Nova build — ${ascendancy || selectedClass.nameEn}`}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="build-setup-field">
              <span className="build-setup-label">Classe (Path of Exile 2)</span>
              <div className="class-grid" role="radiogroup" aria-label="Classe">
                {POE2_CLASSES.map((cls) => {
                  const active = cls.id === selectedClass.id;
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`class-option class-option-card ${active ? "selected" : ""}`}
                      onClick={() => handleSelectClass(cls.id)}
                    >
                      <ClassCrest className={cls.id} variant="banner" />
                      <div className="class-option-text">
                        <div className="class-option-name">{cls.nameEn}</div>
                        {cls.namePt !== cls.nameEn && (
                          <div className="class-option-attr">{cls.namePt}</div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="build-setup-field">
              <span className="build-setup-label">Ascendência (opcional)</span>
              <div className="row" style={{ gap: 8 }} role="radiogroup" aria-label="Ascendência">
                <button
                  type="button"
                  role="radio"
                  aria-checked={!ascendancy}
                  className={`class-option class-option-plain ${!ascendancy ? "selected" : ""}`}
                  onClick={() => setAscendancy("")}
                >
                  <span className="class-option-name">Sem ascendência</span>
                </button>
                {selectedClass.ascendancies.map((asc) => {
                  const active = ascendancy === asc;
                  return (
                    <button
                      key={asc}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`class-option class-option-card class-option-asc ${active ? "selected" : ""}`}
                      onClick={() => setAscendancy(asc)}
                    >
                      <ClassCrest className={selectedClass.id} ascendancy={asc} variant="banner" />
                      <span className="class-option-name class-option-text">{asc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="build-setup-row">
              <TuffNumberField
                label="Nível"
                min={1}
                max={100}
                value={level}
                onChange={(e) => setLevel(Number(e.target.value) || 1)}
              />
              <label className="build-setup-inline-select">
                <span className="build-setup-label">Árvore</span>
                <TuffSelect value={treeVersion} onChange={(e) => setTreeVersion(e.target.value)}>
                  <option value="1_0">1.0 (Atual)</option>
                  <option value="0_5">0.5</option>
                  <option value="0_4">0.4</option>
                </TuffSelect>
              </label>
            </div>

            <div className="build-setup-checks">
              <TuffCheckbox
                label="Calcular nível automaticamente pelos pontos de passiva"
                checked={levelFromPassives}
                onChange={(e) => setLevelFromPassives(e.target.checked)}
              />
              {mode === "create" && equippedCount > 0 && (
                <TuffCheckbox
                  label={`Pré-preencher equipamento alvo com ${equippedCount} ${equippedCount === 1 ? "item equipado" : "itens equipados"}`}
                  checked={seedFromGear}
                  onChange={(e) => setSeedFromGear(e.target.checked)}
                />
              )}
            </div>

            <div className="character-build-actions">
              <button type="button" className="btn" onClick={onClose}>
                Cancelar
              </button>
              <button type="submit" className="btn primary">
                {mode === "create" ? "Criar build" : "Aplicar"}
              </button>
            </div>
          </form>
        </TuffPanel>
      </TuffShell>
    </dialog>
  );
}
