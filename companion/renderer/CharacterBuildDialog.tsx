import React, { lazy, Suspense, useEffect, useId, useRef, useState } from "react";
import type { CompanionCharacter, CompanionEquippedGear, CompanionSlot, ImportedDotBuild } from "../shared/types";
import { EmptyState } from "./EmptyState";
import { BuildGearMatch } from "./BuildGearMatch";
import { ClassCrest } from "./ClassCrest";
import { BuildPassives } from "./BuildViews";
import { TuffTextArea } from "./FormControls";
import { TuffPanel, TuffShell, TuffShellHeader } from "./Surface";
import { SurfaceNotice } from "./SurfaceNotice";
import "./character-build.css";

const BuildSkills = lazy(() => import("./BuildSkills"));

export function CharacterBuildDialog({ character, build, gear, hasUnassignedBuild, initialMode, onClose, inline = false }: {
  character: CompanionCharacter;
  build: ImportedDotBuild | null;
  gear: Partial<Record<CompanionSlot, CompanionEquippedGear>>;
  hasUnassignedBuild: boolean;
  initialMode: "details" | "import";
  onClose?: () => void;
  inline?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState(initialMode);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const details = mode === "details" && build;
  const emptyInline = inline && mode === "details" && !build;
  const title = inline || details ? "Detalhes da Build" : build ? "Trocar build" : "Importar build";
  const passivesTitleId = useId();

  useEffect(() => {
    if (!inline && !dialog.current?.open) dialog.current?.showModal();
    if (mode === "import") field.current?.focus();
    else if (!inline) closeButton.current?.focus();
  }, [inline, mode]);

  const passiveDialog = useRef<HTMLDialogElement>(null);
  const passiveStage = useRef<HTMLDivElement>(null);
  const [passivesVisited, setPassivesVisited] = useState(false);
  useEffect(() => {
    let wasFullscreen = false;
    const onFullscreenChange = () => {
      if (document.fullscreenElement === passiveStage.current) {
        wasFullscreen = true;
      } else if (wasFullscreen) {
        wasFullscreen = false;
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
    if (document.fullscreenEnabled) void stage.requestFullscreen?.().catch(() => {});
  }

  async function closePassives() {
    if (document.fullscreenElement === passiveStage.current) await document.exitFullscreen().catch(() => {});
    if (passiveDialog.current?.open) passiveDialog.current.close();
  }

  function close() {
    if (!dialog.current?.open) return;
    dialog.current.close();
    onClose?.();
  }

  async function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    if (busy) return;
    setBusy(true);
    setError(null);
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

  const card = (
      <TuffShell className={inline ? "character-build-inline" : undefined}>
        <TuffShellHeader title={title} subtitle={character.name} aside={(details || !inline) && <>
          {details && <div className="character-build-actions character-build-header-actions">
            <button type="button" className="btn" disabled={busy}
              onClick={() => void run(() => window.luminarch.clearImportedBuild(character.id))}>Remover build</button>
            <button type="button" className="btn primary" disabled={busy}
              onClick={() => { setError(null); setMode("import"); }}>Trocar build</button>
          </div>}
          {!inline && <button ref={closeButton} className="stg-close-btn" type="button" aria-label="Fechar" disabled={busy} onClick={close}>×</button>}
        </>}/>
        <TuffPanel className="character-build-panel">
          {error && <SurfaceNotice tone="error" live>{error}</SurfaceNotice>}
          {details ? (
            <>
              <div>
                <strong>{build.name}</strong>
                <div className="muted character-build-caption character-build-meta">
                  {build.ascendancy && <span aria-hidden="true"><ClassCrest className={build.className} ascendancy={build.ascendancy} size={30} /></span>}
                  <span>{[build.className, build.ascendancy, build.level ? `Nv ${build.level}` : null, build.mainSkill].filter(Boolean).join(" · ")}</span>
                </div>
              </div>
              <div className="build-view-switch" role="group" aria-label="Detalhes da build">
                <span className="character-build-equipment-label">Equipamento</span>
                <button type="button" className="btn" aria-haspopup="dialog" onClick={showPassives}>Passivas</button>
                <button type="button" className="btn" aria-haspopup="dialog" onClick={() => setSkillsOpen(true)}>Skills e gemas</button>
              </div>
              <BuildGearMatch build={build} gear={gear} />
            </>
          ) : emptyInline ? (
            <EmptyState compact title="Nenhuma build importada" description="Importe uma build para ver o equipamento, as passivas e as gemas deste personagem."
              action={{ label: "Importar build", onClick: () => setMode("import") }} />
          ) : (
            <form className="character-build-panel" onSubmit={event => {
              event.preventDefault();
              if (input.trim()) void run(() => window.luminarch.importPob2(input.trim(), character.id));
            }}>
              <p className="muted character-build-caption">Cole um link do pobb.in ou um código de compartilhamento. Também dá pra abrir um arquivo .build ou .xml.</p>
              <TuffTextArea ref={field} aria-label="Link ou código da build" className="mono" rows={4}
                placeholder="Link ou código da build" value={input} disabled={busy} onChange={event => setInput(event.target.value)} />
              <div className="character-build-actions">
                {(inline || build) && <button type="button" className="btn" disabled={busy} onClick={() => { setError(null); setMode("details"); }}>Voltar</button>}
                <button type="button" className="btn" disabled={busy}
                  onClick={() => void run(() => window.luminarch.importDotBuild(character.id))}>Abrir arquivo</button>
                <button type="submit" className="btn primary" disabled={busy || !input.trim()}>{busy ? "Importando…" : "Importar build"}</button>
              </div>
              {!build && hasUnassignedBuild && (
                <div className="character-build-recovery">
                  <p className="muted character-build-caption">A build que você importou antes ainda está salva, mas sem personagem.</p>
                  <button type="button" className="btn" disabled={busy}
                    onClick={() => void run(() => window.luminarch.assignUnassignedBuild(character.id))}>Vincular build anterior a {character.name}</button>
                </div>
              )}
            </form>
          )}
        </TuffPanel>
      </TuffShell>
  );
  return (
    <>
    {inline ? card : (
      <dialog ref={dialog} className={"character-build-dialog" + (details ? " has-build-details" : "")} aria-label={title}
        onCancel={event => { event.preventDefault(); if (!busy) close(); }}
        onClick={event => { if (!busy && event.target === event.currentTarget) close(); }}>
        {card}
      </dialog>
    )}
    {skillsOpen && build && <Suspense fallback={null}><BuildSkills build={build} onClose={() => setSkillsOpen(false)} /></Suspense>}
    <dialog ref={passiveDialog} className="passive-fullscreen-dialog" aria-labelledby={passivesTitleId}
      onCancel={event => { event.preventDefault(); void closePassives(); }}>
      <div ref={passiveStage} className="passive-fullscreen-stage">
        <TuffShellHeader title={<span id={passivesTitleId}>Árvore de passivas</span>} subtitle={build?.name}
          aside={<button type="button" className="stg-close-btn" aria-label="Fechar árvore de passivas" title="Fechar" onClick={() => void closePassives()}>×</button>} />
        {passivesVisited && build && <BuildPassives build={build} />}
      </div>
    </dialog>
    </>
  );
}
