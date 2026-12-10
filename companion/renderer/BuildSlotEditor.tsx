import React, { useEffect, useMemo, useRef, useState } from "react";
import affixCatalog from "../vendor/pob2-skills/item-affixes.json";
import { searchCraftBases } from "../shared/craft-bases";
import { parseCompanionItem } from "../shared/item-adapter";
import type {
  CompanionEquippedGear,
  CompanionSlot,
  PobTargetModKind,
  TargetSlotSpec
} from "../shared/types";
import { CopyIcon, PlusIcon, TrashIcon, XIcon } from "./BuildIcons";
import { SLOT_LABELS } from "./InventoryBoard";
import { TuffSearchField, TuffSelect, TuffTextArea, TuffTextField } from "./FormControls";
import { StatusPill } from "./StatusPill";
import { TuffPanel, TuffShell, TuffShellHeader } from "./Surface";
import { SurfaceNotice } from "./SurfaceNotice";

type EditableMod = {
  kind: PobTargetModKind;
  text: string;
};

const ALL_AFFIXES: Array<{ group: "prefix" | "suffix"; text: string }> = [
  ...affixCatalog.prefix.map((text) => ({ group: "prefix" as const, text })),
  ...affixCatalog.suffix.map((text) => ({ group: "suffix" as const, text }))
];

function initialMods(existing?: TargetSlotSpec): EditableMod[] {
  if (!existing) return [];
  return existing.keyStats.map((text, idx) => ({
    kind: existing.modKinds?.[idx] ?? "explicit",
    text
  }));
}

export function BuildSlotEditor({
  slot,
  existing,
  equipped,
  onSave,
  onClear,
  onClose
}: {
  slot: CompanionSlot;
  existing?: TargetSlotSpec;
  equipped?: CompanionEquippedGear;
  onSave: (spec: TargetSlotSpec) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<"craft" | "paste">("craft");
  const [name, setName] = useState(existing?.name ?? "");
  const [base, setBase] = useState(existing?.base ?? "");
  const [baseQuery, setBaseQuery] = useState("");
  const [mods, setMods] = useState<EditableMod[]>(() => initialMods(existing));
  const [affixQuery, setAffixQuery] = useState("");
  const [affixGroup, setAffixGroup] = useState<"all" | "prefix" | "suffix">("all");
  const [pasteText, setPasteText] = useState("");
  const [pasteError, setPasteError] = useState<string | null>(null);

  useEffect(() => {
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
  }, []);

  const baseMatches = useMemo(() => searchCraftBases(baseQuery, 8), [baseQuery]);

  const affixMatches = useMemo(() => {
    const q = affixQuery.trim().toLowerCase();
    return ALL_AFFIXES.filter((entry) => {
      if (affixGroup !== "all" && entry.group !== affixGroup) return false;
      if (!q) return true;
      return entry.text.toLowerCase().includes(q);
    }).slice(0, 24);
  }, [affixQuery, affixGroup]);

  function applyEquipped() {
    if (!equipped) return;
    setName(equipped.name || equipped.base || SLOT_LABELS[slot]);
    setBase(equipped.base || "");
    setMods(
      equipped.modDetails
        .filter((m) => m.text.trim())
        .slice(0, 8)
        .map((m) => {
          const k = m.kind.toLowerCase();
          const kind: PobTargetModKind =
            k === "implicit" || k === "rune" || k === "enchant" ? k : "explicit";
          return { kind, text: m.text };
        })
    );
    setTab("craft");
  }

  function applyPastedText() {
    const trimmed = pasteText.trim();
    if (!trimmed) return;
    try {
      const parsed = parseCompanionItem(trimmed);
      if (!parsed) {
        setPasteError("Não foi possível reconhecer um item do PoE 2 nesse texto.");
        return;
      }
      setName(parsed.name || parsed.base || SLOT_LABELS[slot]);
      setBase(parsed.base || "");
      setMods(
        parsed.modDetails
          .filter((m) => m.text.trim())
          .slice(0, 8)
          .map((m) => {
            const k = m.kind.toLowerCase();
            const kind: PobTargetModKind =
              k === "implicit" || k === "rune" || k === "enchant" ? k : "explicit";
            return { kind, text: m.text };
          })
      );
      setPasteError(null);
      setTab("craft");
    } catch {
      setPasteError("Não foi possível ler o texto do item. Copie um item no jogo com Ctrl+C.");
    }
  }

  function handleAddAffix(template: string) {
    const formatted = template
      .replace(/^#%/, "+20%")
      .replace(/^#/, "+40")
      .replace(/#%/g, "20%")
      .replace(/#/g, "30");
    setMods((prev) => [...prev, { kind: "explicit", text: formatted }]);
  }

  function handleSave(event: React.FormEvent) {
    event.preventDefault();
    const cleanedMods = mods
      .map((m) => ({ kind: m.kind, text: m.text.trim() }))
      .filter((m) => m.text.length > 0);
    const finalBase = base.trim() || undefined;
    const finalName = name.trim() || finalBase || SLOT_LABELS[slot];
    onSave({
      slot,
      name: finalName,
      base: finalBase,
      keyStats: cleanedMods.map((m) => m.text),
      ...(cleanedMods.length ? { modKinds: cleanedMods.map((m) => m.kind) } : {})
    });
  }

  return (
    <dialog
      ref={dialogRef}
      className="character-build-dialog build-slot-editor-dialog"
      aria-label={`Editar slot ${SLOT_LABELS[slot]}`}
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
          title={`Item alvo — ${SLOT_LABELS[slot]}`}
          subtitle="Monte manualmente, busque afixos ou cole um item copiado do jogo"
          aside={
            <button type="button" className="stg-close-btn" aria-label="Fechar" onClick={onClose}>
              <XIcon size={15} />
            </button>
          }
        />
        <TuffPanel>
          <div className="build-editor-topbar">
            <div className="build-slot-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "craft"}
                className={`tab-btn${tab === "craft" ? " active" : ""}`}
                onClick={() => setTab("craft")}
              >
                Montar item
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "paste"}
                className={`tab-btn${tab === "paste" ? " active" : ""}`}
                onClick={() => setTab("paste")}
              >
                Colar texto (Ctrl+C)
              </button>
            </div>
            {equipped && (
              <button type="button" className="btn build-btn-icon" onClick={applyEquipped}>
                <CopyIcon size={13} />
                Copiar do gear equipado
              </button>
            )}
          </div>

          {tab === "paste" ? (
            <div className="build-setup-form">
              {pasteError && <SurfaceNotice tone="error" live>{pasteError}</SurfaceNotice>}
              <p className="muted character-build-caption">
                Cole o texto de um item do Path of Exile 2 (PT-BR ou EN) para preencher automaticamente a base e os modificadores alvo.
              </p>
              <TuffTextArea
                className="mono"
                rows={8}
                placeholder="Cole aqui o texto copiado com Ctrl+C no jogo..."
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
              />
              <div className="character-build-actions">
                <button type="button" className="btn" onClick={() => setTab("craft")}>
                  Voltar
                </button>
                <button
                  type="button"
                  className="btn primary"
                  disabled={!pasteText.trim()}
                  onClick={applyPastedText}
                >
                  Ler item e editar
                </button>
              </div>
            </div>
          ) : (
            <form className="build-setup-form" onSubmit={handleSave}>
              <div className="build-setup-row">
                <div className="build-setup-field">
                  <label className="build-setup-label" htmlFor="slot-item-name">
                    Nome do item
                  </label>
                  <TuffTextField
                    id="slot-item-name"
                    placeholder={`Ex.: ${SLOT_LABELS[slot]} Raro`}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="build-setup-field">
                  <label className="build-setup-label" htmlFor="slot-item-base">
                    Base do item
                  </label>
                  <TuffTextField
                    id="slot-item-base"
                    placeholder="Ex.: Dualstring Bow, Breach Ring..."
                    value={base}
                    onChange={(e) => setBase(e.target.value)}
                  />
                </div>
              </div>

              <div className="build-setup-field">
                <span className="build-setup-label">Buscar base oficial</span>
                <TuffSearchField
                  compact
                  placeholder="Buscar base por nome PT/EN ou categoria..."
                  value={baseQuery}
                  onChange={(e) => setBaseQuery(e.target.value)}
                  onClear={() => setBaseQuery("")}
                />
                <div className="build-asc-row">
                  {baseMatches.map((entry) => (
                    <button
                      key={entry.name}
                      type="button"
                      className={`build-asc-pill${base === entry.name ? " is-active" : ""}`}
                      onClick={() => {
                        setBase(entry.name);
                        if (!name.trim()) setName(entry.namePt || entry.name);
                      }}
                    >
                      <span>{entry.namePt}</span>
                      <small className="muted">{entry.name}</small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="build-setup-field">
                <div className="build-editor-topbar">
                  <span className="build-setup-label">Atributos alvo ({mods.length})</span>
                  <button
                    type="button"
                    className="btn build-btn-icon"
                    onClick={() => setMods((prev) => [...prev, { kind: "explicit", text: "" }])}
                  >
                    <PlusIcon size={13} />
                    Atributo livre
                  </button>
                </div>
                {mods.map((mod, idx) => (
                  <div key={idx} className="build-slot-mod-row">
                    <TuffSelect
                      className="tuff-field-sm"
                      aria-label="Tipo de modificador"
                      value={mod.kind}
                      onChange={(e) => {
                        const kind = e.target.value as PobTargetModKind;
                        setMods((prev) => prev.map((item, i) => (i === idx ? { ...item, kind } : item)));
                      }}
                    >
                      <option value="explicit">Explícito</option>
                      <option value="implicit">Implícito</option>
                      <option value="rune">Runa</option>
                      <option value="enchant">Encantamento</option>
                    </TuffSelect>
                    <TuffTextField
                      className="tuff-field-sm"
                      placeholder="Ex.: +80 to maximum Life"
                      value={mod.text}
                      onChange={(e) => {
                        const text = e.target.value;
                        setMods((prev) => prev.map((item, i) => (i === idx ? { ...item, text } : item)));
                      }}
                    />
                    <button
                      type="button"
                      className="stg-close-btn"
                      aria-label="Remover atributo"
                      onClick={() => setMods((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <XIcon size={13} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="build-setup-field">
                <div className="build-editor-topbar">
                  <span className="build-setup-label">Catálogo de afixos do PoE 2</span>
                  <div className="build-slot-tabs">
                    <button type="button" className={`tab-btn${affixGroup === "all" ? " active" : ""}`} onClick={() => setAffixGroup("all")}>Todos</button>
                    <button type="button" className={`tab-btn${affixGroup === "prefix" ? " active" : ""}`} onClick={() => setAffixGroup("prefix")}>Prefixos</button>
                    <button type="button" className={`tab-btn${affixGroup === "suffix" ? " active" : ""}`} onClick={() => setAffixGroup("suffix")}>Sufixos</button>
                  </div>
                </div>
                <TuffSearchField
                  compact
                  placeholder="Filtrar afixos (ex.: maximum life, fire resistance, attack speed)..."
                  value={affixQuery}
                  onChange={(e) => setAffixQuery(e.target.value)}
                  onClear={() => setAffixQuery("")}
                />
                <div className="build-slot-affix-picker">
                  {affixMatches.map((entry, idx) => (
                    <button
                      key={`${entry.group}-${idx}`}
                      type="button"
                      className="build-slot-affix-item"
                      onClick={() => handleAddAffix(entry.text)}
                    >
                      <span>{entry.text}</span>
                      <StatusPill tone="neutral" size="sm">
                        {entry.group === "prefix" ? "Prefixo" : "Sufixo"}
                      </StatusPill>
                    </button>
                  ))}
                </div>
              </div>

              <div className="character-build-actions">
                {existing && (
                  <button
                    type="button"
                    className="btn build-btn-icon"
                    style={{ marginRight: "auto" }}
                    onClick={onClear}
                  >
                    <TrashIcon size={13} />
                    Limpar slot
                  </button>
                )}
                <button type="button" className="btn" onClick={onClose}>
                  Cancelar
                </button>
                <button type="submit" className="btn primary">
                  Salvar slot
                </button>
              </div>
            </form>
          )}
        </TuffPanel>
      </TuffShell>
    </dialog>
  );
}
