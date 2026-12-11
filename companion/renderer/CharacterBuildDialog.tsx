import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { analyzeBuild } from "../shared/build-validation";
import type {
  CompanionCharacter,
  CompanionEquippedGear,
  CompanionSlot,
  ImportedDotBuild,
  TargetSlotSpec
} from "../shared/types";
import { EmptyState } from "./EmptyState";
import { BuildGearMatch } from "./BuildGearMatch";
import { BuildOverview } from "./BuildOverview";
import { claimTreeEscape } from "../shared/tree-escape";
import { BuildLibraryDialog } from "./BuildLibraryDialog";
import { BuildSetupDialog } from "./BuildSetupDialog";
import { lookupGemRequirement } from "./BuildSkills";
import { BuildSkillsEditor } from "./BuildSkillsEditor";
import { BuildSlotEditor } from "./BuildSlotEditor";
import { ClassCrest } from "./ClassCrest";
import { BuildPassives } from "./BuildViews";
import {
  AlertTriangleIcon,
  DownloadIcon,
  FileTextIcon,
  FolderIcon,
  GitBranchIcon,
  LayoutIcon,
  PlusIcon,
  RedoIcon,
  SaveIcon,
  ShieldIcon,
  SlidersIcon,
  SparklesIcon,
  TrashIcon,
  UndoIcon,
  UploadIcon,
  XIcon
} from "./BuildIcons";
import { TuffTextArea, TuffTextField } from "./FormControls";
import { StatusPill } from "./StatusPill";
import { TuffInset, TuffPanel, TuffShell, TuffShellHeader } from "./Surface";
import { SurfaceNotice } from "./SurfaceNotice";
import { useBuildDraft } from "./useBuildDraft";
import "./character-build.css";
import "./build-editor.css";

type EditorSection = "overview" | "equipment" | "skills" | "notes";
const SECTION_KEY = "luminarch.buildSection";
const SECTIONS: readonly EditorSection[] = ["overview", "equipment", "skills", "notes"];
/** The last section stays open for the session (so the Overview reopens as Overview). */
function readSection(): EditorSection {
  try {
    const stored = window.sessionStorage.getItem(SECTION_KEY) as EditorSection | null;
    return stored && SECTIONS.includes(stored) ? stored : "equipment";
  } catch { return "equipment"; }
}

type KeyboardLock = { lock?: (keys?: string[]) => Promise<void>; unlock?: () => void };
function lockEscape() {
  try { void (navigator as Navigator & { keyboard?: KeyboardLock }).keyboard?.lock?.(["Escape"])?.catch(() => {}); } catch { /* unsupported */ }
}
function unlockEscape() {
  try { (navigator as Navigator & { keyboard?: KeyboardLock }).keyboard?.unlock?.(); } catch { /* unsupported */ }
}

export function CharacterBuildDialog({
  character,
  build,
  gear,
  hasUnassignedBuild,
  initialMode,
  onClose,
  inline = false,
  active = true
}: {
  character: CompanionCharacter;
  build: ImportedDotBuild | null;
  gear: Partial<Record<CompanionSlot, CompanionEquippedGear>>;
  hasUnassignedBuild: boolean;
  initialMode: "details" | "import" | "create";
  onClose?: () => void;
  inline?: boolean;
  active?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState<"details" | "import">(initialMode === "import" ? "import" : "details");
  const [section, setSectionState] = useState<EditorSection>(readSection);
  const setSection = (next: EditorSection) => {
    setSectionState(next);
    try { window.sessionStorage.setItem(SECTION_KEY, next); } catch { /* storage unavailable */ }
  };
  const [setupMode, setSetupMode] = useState<"create" | "edit" | null>(initialMode === "create" ? "create" : null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<CompanionSlot | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [warningsOpen, setWarningsOpen] = useState(false);
  const [treeAttributes, setTreeAttributes] = useState<{ str: number; dex: number; int: number }>({
    str: 0,
    dex: 0,
    int: 0
  });
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { draft, dirty, canUndo, canRedo, update, undo, redo, markSaved } = useBuildDraft(build);
  const activeBuild = draft;
  const details = mode === "details" && Boolean(activeBuild);
  const emptyInline = inline && mode === "details" && !activeBuild;
  const title = inline || details ? "Editor de Build" : activeBuild ? "Importar / trocar build" : "Importar build";
  const passivesTitleId = useId();

  const metrics = useMemo(
    () =>
      activeBuild
        ? analyzeBuild(activeBuild, {
            treeAttributes,
            lookupGem: (name, level) => lookupGemRequirement(name, level)
          })
        : null,
    [activeBuild, treeAttributes]
  );

  useEffect(() => {
    if (!inline && !setupMode && !dialog.current?.open) dialog.current?.showModal();
    if (mode === "import") field.current?.focus();
    else if (!inline && !setupMode) closeButton.current?.focus();
  }, [inline, mode, setupMode]);

  const passiveDialog = useRef<HTMLDialogElement>(null);
  const passiveStage = useRef<HTMLDivElement>(null);
  const [passivesVisited, setPassivesVisited] = useState(false);
  const closingPassives = useRef(false);
  useEffect(() => {
    let wasFullscreen = false;
    const onFullscreenChange = () => {
      if (document.fullscreenElement === passiveStage.current) {
        wasFullscreen = true;
      } else if (wasFullscreen) {
        wasFullscreen = false;
        unlockEscape();
        // If the browser used that Esc to leave fullscreen while the tree still had a chooser or
        // pending changes open, the tree cancels those instead and stays open (windowed).
        if (!closingPassives.current && claimTreeEscape(passiveStage.current)) return;
        passiveDialog.current?.close();
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  function showPassives() {
    const panel = passiveDialog.current;
    const stage = passiveStage.current;
    if (!panel || !stage || panel.open) return;
    setPassivesVisited(true);
    panel.showModal();
    if (document.fullscreenEnabled) {
      // Keyboard Lock keeps a single Esc inside the page (hold Esc still leaves fullscreen), so the
      // tree can cancel its chooser/pending changes before the dialog closes.
      void stage.requestFullscreen?.().then(() => lockEscape()).catch(() => {});
    }
  }

  async function closePassives() {
    closingPassives.current = true;
    try {
      if (document.fullscreenElement === passiveStage.current) await document.exitFullscreen().catch(() => {});
      if (passiveDialog.current?.open) passiveDialog.current.close();
    } finally {
      closingPassives.current = false;
    }
  }

  function close() {
    if (!dialog.current?.open) return;
    dialog.current.close();
    onClose?.();
  }

  const persistBuild = useCallback(
    async (toSave: ImportedDotBuild) => {
      if (busy) return;
      setBusy(true);
      setError(null);
      setNotice(null);
      try {
        const res = await window.luminarch.saveBuild(character.id, toSave, true);
        if (res.ok && res.build) {
          markSaved(res.build);
          setNotice("Build salva na biblioteca e vinculada ao personagem.");
        } else {
          setError(res.error ?? "Não foi possível salvar a build.");
        }
      } catch {
        setError("Não foi possível salvar a build.");
      } finally {
        setBusy(false);
      }
    },
    [busy, character.id, markSaved]
  );

  useEffect(() => {
    if (!active || !details || !activeBuild) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inInput = Boolean(
        target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")
      );
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void persistBuild(activeBuild);
      } else if (!inInput && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (!inInput && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, details, activeBuild, persistBuild, undo, redo]);

  async function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await action();
      if (result.ok && inline) {
        setInput("");
        setMode("details");
      } else if (result.ok) close();
      else if (result.error !== "Importação cancelada.") setError(result.error ?? "Não foi possível atualizar a build.");
    } catch {
      setError("Não foi possível atualizar a build.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateOrEditSetup(nextBuild: ImportedDotBuild) {
    setSetupMode(null);
    if (setupMode === "create") {
      setMode("details");
      setSection("equipment");
      await persistBuild(nextBuild);
    } else {
      update(() => nextBuild);
    }
  }

  function handleSaveSlot(slotSpec: TargetSlotSpec) {
    update((current) => ({
      ...current,
      targetSlots: {
        ...current.targetSlots,
        [slotSpec.slot]: slotSpec
      }
    }));
    setEditingSlot(null);
  }

  function handleClearSlot(slot: CompanionSlot) {
    update((current) => {
      const nextSlots = { ...current.targetSlots };
      delete nextSlots[slot];
      return { ...current, targetSlots: nextSlots };
    });
    setEditingSlot(null);
  }

  async function handleExport(format: "json" | "pob-code" | "file-json" | "file-xml") {
    if (!activeBuild) return;
    setError(null);
    setNotice(null);
    const res = await window.luminarch.exportBuild(activeBuild, format);
    if (res.ok) {
      setNotice(
        format === "json"
          ? "JSON da build copiado para a área de transferência."
          : format === "pob-code"
            ? "Código compartilhável PoB2 copiado para a área de transferência."
            : "Arquivo da build exportado com sucesso."
      );
      setExportOpen(false);
    } else if (res.error !== "Exportação cancelada.") {
      setError(res.error ?? "Não foi possível exportar a build.");
    }
  }

  const skillGroupCount = activeBuild
    ? (activeBuild.skillSets?.find((s) => s.id === activeBuild.activeSkillSet)?.groups.length ??
        activeBuild.skillSets?.[0]?.groups.length ??
        activeBuild.skills.length)
    : 0;

  // Shared by the Notas tab and the Overview notes panel.
  const notesEditor = activeBuild ? (
    <div className="build-notes-editor">
      <p className="muted character-build-caption">
        Anote prioridades de leveling, metas de atributos, chefes ou observações da sua build.
      </p>
      <TuffTextArea
        className="build-notes-textarea"
        aria-label="Notas da build"
        placeholder="Ex.: Atos 1–3 focar em resistência a Fogo e velocidade de movimento nas botas..."
        value={activeBuild.notes.join("\n")}
        onChange={(e) => {
          const lines = e.target.value.split(/\r?\n/);
          update((current) => ({
            ...current,
            notes: lines.length === 1 && lines[0] === "" ? [] : lines
          }));
        }}
      />
    </div>
  ) : null;

  const card = (
    <TuffShell className={inline ? "character-build-inline" : undefined}>
      <TuffShellHeader
        title={title}
        subtitle={character.name}
        aside={
          <>
            <div className="character-build-actions character-build-header-actions">
              <button
                type="button"
                className="btn build-btn-icon"
                disabled={busy}
                onClick={() => setLibraryOpen(true)}
              >
                <FolderIcon />
                Minhas builds
              </button>
              <button
                type="button"
                className="btn build-btn-icon"
                disabled={busy}
                onClick={() => setSetupMode("create")}
              >
                <PlusIcon />
                Nova build
              </button>
              {details && (
                <>
                  <button
                    type="button"
                    className="btn build-btn-icon"
                    disabled={busy}
                    onClick={() => {
                      setError(null);
                      setMode("import");
                    }}
                  >
                    <UploadIcon />
                    Importar
                  </button>
                  <button
                    type="button"
                    className="btn build-btn-icon"
                    disabled={busy}
                    onClick={() => void run(() => window.luminarch.clearImportedBuild(character.id))}
                  >
                    <TrashIcon />
                    Remover
                  </button>
                </>
              )}
            </div>
            {!inline && (
              <button
                ref={closeButton}
                className="stg-close-btn"
                type="button"
                aria-label="Fechar"
                disabled={busy}
                onClick={close}
              >
                <XIcon size={15} />
              </button>
            )}
          </>
        }
      />
      <TuffPanel className="character-build-panel">
        {error && <SurfaceNotice tone="error" live>{error}</SurfaceNotice>}
        {notice && <SurfaceNotice tone="info" live>{notice}</SurfaceNotice>}
        {details && activeBuild ? (
          <>
            <div className="build-editor-topbar">
              <div className="build-editor-title-group">
                <ClassCrest className={activeBuild.className} ascendancy={activeBuild.ascendancy} size={30} />
                <TuffTextField
                  type="text"
                  className="tuff-field-sm build-name-input"
                  aria-label="Nome da build"
                  value={activeBuild.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    update((current) => ({ ...current, name }));
                  }}
                />
                {dirty && <StatusPill tone="warning" size="sm">Não salvo</StatusPill>}
                <button
                  type="button"
                  className="build-char-pill"
                  title="Editar classe, ascendência e nível"
                  onClick={() => setSetupMode("edit")}
                >
                  <SlidersIcon size={12} />
                  <span>
                    {[
                      activeBuild.level ? `Nv ${activeBuild.level}` : "Nv 1",
                      activeBuild.ascendancy || activeBuild.className || "Classe"
                    ].join(" · ")}
                  </span>
                </button>
                {metrics && metrics.warnings.length > 0 && (
                  <button
                    type="button"
                    className="build-warnings-trigger"
                    aria-expanded={warningsOpen}
                    onClick={() => setWarningsOpen((open) => !open)}
                  >
                    <StatusPill tone="warning" size="sm" icon={<AlertTriangleIcon size={12} />}>
                      {metrics.warnings.length} {metrics.warnings.length === 1 ? "aviso" : "avisos"}
                    </StatusPill>
                  </button>
                )}
              </div>

              <div className="character-build-actions">
                <button
                  type="button"
                  className="btn build-btn-icon"
                  disabled={!canUndo || busy}
                  aria-label="Desfazer"
                  title="Desfazer (Ctrl+Z)"
                  onClick={undo}
                >
                  <UndoIcon />
                </button>
                <button
                  type="button"
                  className="btn build-btn-icon"
                  disabled={!canRedo || busy}
                  aria-label="Refazer"
                  title="Refazer (Ctrl+Y)"
                  onClick={redo}
                >
                  <RedoIcon />
                </button>
                <button
                  type="button"
                  className="btn build-btn-icon"
                  aria-expanded={exportOpen}
                  onClick={() => setExportOpen((open) => !open)}
                >
                  <DownloadIcon />
                  Exportar
                </button>
                <button
                  type="button"
                  className="btn primary build-btn-icon"
                  disabled={busy}
                  title="Salvar build (Ctrl+S)"
                  onClick={() => void persistBuild(activeBuild)}
                >
                  <SaveIcon />
                  {busy ? "Salvando…" : "Salvar"}
                </button>
              </div>
            </div>

            {warningsOpen && metrics && metrics.warnings.length > 0 && (
              <TuffInset className="build-warnings-list">
                {metrics.warnings.map((w) => (
                  <div key={w.id} className="build-warnings-item">
                    <StatusPill tone={w.severity === "warn" ? "warning" : "neutral"} size="sm">
                      {w.section}
                    </StatusPill>
                    <span>{w.message}</span>
                  </div>
                ))}
              </TuffInset>
            )}

            {exportOpen && (
              <TuffInset className="build-export-menu">
                <span className="muted" style={{ fontSize: 12, marginRight: "auto" }}>
                  Exportar build:
                </span>
                <button type="button" className="btn" onClick={() => void handleExport("pob-code")}>
                  Copiar código PoB2
                </button>
                <button type="button" className="btn" onClick={() => void handleExport("json")}>
                  Copiar JSON
                </button>
                <button type="button" className="btn" onClick={() => void handleExport("file-json")}>
                  Salvar .build
                </button>
                <button type="button" className="btn" onClick={() => void handleExport("file-xml")}>
                  Salvar .xml
                </button>
              </TuffInset>
            )}

            <div className="build-section-bar">
              <div className="build-section-tabs" role="tablist" aria-label="Seções da build">
                <button
                  type="button"
                  role="tab"
                  aria-selected={section === "overview"}
                  className={`tab-btn${section === "overview" ? " active" : ""}`}
                  onClick={() => setSection("overview")}
                  title="Equipamento, skills e árvore lado a lado, sem comparação"
                >
                  <LayoutIcon size={13} />
                  <span>Visão geral</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={section === "equipment"}
                  className={`tab-btn${section === "equipment" ? " active" : ""}`}
                  onClick={() => setSection("equipment")}
                >
                  <ShieldIcon size={13} />
                  <span>Equipamento</span>
                  <span className="build-section-count">{metrics?.slotCount ?? 0}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={section === "skills"}
                  className={`tab-btn${section === "skills" ? " active" : ""}`}
                  onClick={() => setSection("skills")}
                >
                  <SparklesIcon size={13} />
                  <span>Skills e gemas</span>
                  <span className="build-section-count">{skillGroupCount}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={section === "notes"}
                  className={`tab-btn${section === "notes" ? " active" : ""}`}
                  onClick={() => setSection("notes")}
                >
                  <FileTextIcon size={13} />
                  <span>Notas</span>
                  <span className="build-section-count">{activeBuild.notes.length}</span>
                </button>
              </div>
              <button
                type="button"
                className="btn build-btn-icon"
                aria-haspopup="dialog"
                onClick={showPassives}
              >
                <GitBranchIcon size={13} />
                <span>Árvore de passivas</span>
                <StatusPill tone="neutral" size="sm">{metrics?.passiveCount ?? 0}</StatusPill>
              </button>
            </div>

            <div className={`build-editor-stage${section === "overview" ? " is-overview" : ""}`}>
              {section === "overview" && (
                <BuildOverview
                  build={activeBuild}
                  spiritPool={metrics?.spiritPool ?? 100}
                  notes={notesEditor}
                  onChange={update}
                  onEditSlot={(slot) => setEditingSlot(slot)}
                  onClearSlot={handleClearSlot}
                  onTreeAttributes={setTreeAttributes}
                />
              )}
              {section === "equipment" && (
                <BuildGearMatch
                  build={activeBuild}
                  gear={gear}
                  onEditSlot={(slot) => setEditingSlot(slot)}
                  onClearSlot={handleClearSlot}
                />
              )}

              {section === "skills" && (
                <BuildSkillsEditor
                  build={activeBuild}
                  spiritPool={metrics?.spiritPool ?? 100}
                  onChange={update}
                />
              )}

              {section === "notes" && notesEditor}
            </div>

            {metrics && (
              <TuffInset className="build-summary-strip">
                <div className="build-summary-metric">
                  <span className="build-summary-metric-label">Passivas</span>
                  <span
                    className={`build-summary-metric-value${
                      metrics.passiveCount > metrics.maxPassivePoints ? " is-warn" : ""
                    }`}
                  >
                    {metrics.passiveCount} / {metrics.maxPassivePoints} pts
                  </span>
                </div>
                <div className="build-summary-metric">
                  <span className="build-summary-metric-label">Atributos (est.)</span>
                  <span className="build-summary-metric-value">
                    {metrics.attributes.str} For · {metrics.attributes.dex} Des · {metrics.attributes.int} Int
                  </span>
                </div>
                <div className="build-summary-metric">
                  <span className="build-summary-metric-label">Espírito</span>
                  <span
                    className={`build-summary-metric-value${
                      metrics.estimatedSpiritUsed > metrics.spiritPool ? " is-warn" : ""
                    }`}
                  >
                    ~{metrics.estimatedSpiritUsed} / {metrics.spiritPool}
                  </span>
                </div>
                <div className="build-summary-metric">
                  <span className="build-summary-metric-label">Skill principal</span>
                  <span className="build-summary-metric-value">
                    {activeBuild.mainSkill || "Não definida"}
                  </span>
                </div>
              </TuffInset>
            )}
          </>
        ) : emptyInline ? (
          <div>
            <EmptyState
              compact
              title="Nenhuma build ativa"
              description="Crie uma build do zero dentro do app, abra uma build salva ou importe um código do PoB2 / pobb.in."
            />
            <div className="build-empty-actions">
              <button type="button" className="btn primary build-btn-icon" onClick={() => setSetupMode("create")}>
                <PlusIcon />
                Criar nova build
              </button>
              <button type="button" className="btn build-btn-icon" onClick={() => setMode("import")}>
                <UploadIcon />
                Importar PoB2 / pobb.in
              </button>
              <button type="button" className="btn build-btn-icon" onClick={() => setLibraryOpen(true)}>
                <FolderIcon />
                Minhas builds
              </button>
            </div>
          </div>
        ) : (
          <form
            className="character-build-panel"
            onSubmit={(event) => {
              event.preventDefault();
              if (input.trim()) void run(() => window.luminarch.importPob2(input.trim(), character.id));
            }}
          >
            <p className="muted character-build-caption">
              Cole um link do pobb.in ou um código de compartilhamento. Também dá pra abrir um arquivo .build ou .xml.
            </p>
            <TuffTextArea
              ref={field}
              aria-label="Link ou código da build"
              className="mono"
              rows={4}
              placeholder="Link ou código da build"
              value={input}
              disabled={busy}
              onChange={(event) => setInput(event.target.value)}
            />
            <div className="character-build-actions">
              {(inline || activeBuild) && (
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => {
                    setError(null);
                    setMode("details");
                  }}
                >
                  Voltar
                </button>
              )}
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => void run(() => window.luminarch.importDotBuild(character.id))}
              >
                Abrir arquivo
              </button>
              <button type="submit" className="btn primary" disabled={busy || !input.trim()}>
                {busy ? "Importando…" : "Importar build"}
              </button>
            </div>
            {!activeBuild && hasUnassignedBuild && (
              <div className="character-build-recovery">
                <p className="muted character-build-caption">
                  A build que você importou antes ainda está salva, mas sem personagem.
                </p>
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => void run(() => window.luminarch.assignUnassignedBuild(character.id))}
                >
                  Vincular build anterior a {character.name}
                </button>
              </div>
            )}
          </form>
        )}
      </TuffPanel>
    </TuffShell>
  );

  return (
    <>
      {inline ? (
        card
      ) : (
        <dialog
          ref={dialog}
          className={"character-build-dialog" + (details ? " has-build-details" : "")}
          aria-label={title}
          onCancel={(event) => {
            event.preventDefault();
            if (!busy) close();
          }}
          onClick={(event) => {
            if (!busy && event.target === event.currentTarget) close();
          }}
        >
          {card}
        </dialog>
      )}

      {setupMode && (
        <BuildSetupDialog
          mode={setupMode}
          initialBuild={setupMode === "edit" ? activeBuild : null}
          defaultClass={character.class}
          defaultAscendancy={character.ascendancy}
          defaultLevel={character.level}
          equippedGear={gear}
          onConfirm={(nextBuild) => void handleCreateOrEditSetup(nextBuild)}
          onClose={() => {
            setSetupMode(null);
            if (!inline && !activeBuild) onClose?.();
          }}
        />
      )}

      {libraryOpen && (
        <BuildLibraryDialog
          characterId={character.id}
          characterName={character.name}
          onCreateNew={() => {
            setLibraryOpen(false);
            setSetupMode("create");
          }}
          onLoaded={() => {
            setLibraryOpen(false);
            setMode("details");
          }}
          onClose={() => setLibraryOpen(false)}
        />
      )}

      {editingSlot && activeBuild && (
        <BuildSlotEditor
          slot={editingSlot}
          existing={activeBuild.targetSlots[editingSlot]}
          equipped={gear[editingSlot]}
          onSave={handleSaveSlot}
          onClear={() => handleClearSlot(editingSlot)}
          onClose={() => setEditingSlot(null)}
        />
      )}

      <dialog
        ref={passiveDialog}
        className="passive-fullscreen-dialog"
        aria-labelledby={passivesTitleId}
        onCancel={(event) => {
          event.preventDefault();
          void closePassives();
        }}
      >
        <div ref={passiveStage} className="passive-fullscreen-stage">
          <TuffShellHeader
            title={<span id={passivesTitleId}>Árvore de passivas</span>}
            subtitle={activeBuild?.name}
            aside={
              <button
                type="button"
                className="stg-close-btn"
                aria-label="Fechar árvore de passivas"
                title="Fechar"
                onClick={() => void closePassives()}
              >
                <XIcon size={15} />
              </button>
            }
          />
          {passivesVisited && activeBuild && (
            <BuildPassives
              build={activeBuild}
              onChange={update}
              onTreeAttributes={setTreeAttributes}
            />
          )}
        </div>
      </dialog>
    </>
  );
}
