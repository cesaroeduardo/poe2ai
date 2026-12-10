import React, { useEffect, useMemo, useRef, useState } from "react";
import type { SavedBuildSummary } from "../shared/types";
import { CopyIcon, PlusIcon, TrashIcon, XIcon } from "./BuildIcons";
import { ClassCrest } from "./ClassCrest";
import { EmptyState } from "./EmptyState";
import { TuffSearchField } from "./FormControls";
import { TuffInset, TuffPanel, TuffShell, TuffShellHeader } from "./Surface";
import { SurfaceNotice } from "./SurfaceNotice";

export function BuildLibraryDialog({
  characterId,
  characterName,
  onCreateNew,
  onLoaded,
  onClose
}: {
  characterId: string;
  characterName: string;
  onCreateNew: () => void;
  onLoaded: () => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [builds, setBuilds] = useState<SavedBuildSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const res = await window.luminarch.listSavedBuilds();
      if (res.ok) setBuilds(res.builds);
      else setError(res.error ?? "Não foi possível carregar suas builds.");
    } catch {
      setError("Não foi possível carregar suas builds.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
    void refresh();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return builds;
    return builds.filter((b) =>
      [b.name, b.className, b.ascendancy, b.mainSkill]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [builds, query]);

  async function handleLoad(buildId: string) {
    setBusyId(buildId);
    setError(null);
    try {
      const res = await window.luminarch.loadSavedBuild(buildId, characterId);
      if (res.ok) {
        onLoaded();
      } else {
        setError(res.error ?? "Não foi possível carregar a build.");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDuplicate(buildId: string) {
    setBusyId(buildId);
    setError(null);
    try {
      const res = await window.luminarch.duplicateSavedBuild(buildId);
      if (res.ok) await refresh();
      else setError(res.error ?? "Não foi possível duplicar a build.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(buildId: string) {
    setBusyId(buildId);
    setError(null);
    try {
      const res = await window.luminarch.deleteSavedBuild(buildId);
      if (res.ok) setBuilds((prev) => prev.filter((b) => b.id !== buildId));
      else setError(res.error ?? "Não foi possível excluir a build.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="character-build-dialog build-library-dialog"
      aria-label="Minhas builds"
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
          title="Minhas builds"
          subtitle={`Vincular ou gerenciar builds para ${characterName}`}
          aside={
            <div className="character-build-actions">
              <button type="button" className="btn primary build-btn-icon" onClick={onCreateNew}>
                <PlusIcon size={13} />
                Nova build
              </button>
              <button type="button" className="stg-close-btn" aria-label="Fechar" onClick={onClose}>
                <XIcon size={15} />
              </button>
            </div>
          }
        />
        <TuffPanel className="character-build-panel">
          {error && <SurfaceNotice tone="error" live>{error}</SurfaceNotice>}
          <TuffSearchField
            compact
            placeholder="Buscar por nome, classe, ascendência ou skill..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery("")}
          />
          {loading ? (
            <p className="muted">Carregando builds salvas…</p>
          ) : !filtered.length ? (
            <EmptyState
              compact
              title={query ? "Nenhuma build encontrada" : "Nenhuma build salva ainda"}
              description={
                query
                  ? "Tente outro termo de busca."
                  : "Crie uma nova build do zero ou importe um link do pobb.in para montar sua biblioteca."
              }
              action={!query ? { label: "Nova build", onClick: onCreateNew } : undefined}
            />
          ) : (
            <div className="build-library-list">
              {filtered.map((item) => (
                <TuffInset key={item.id} className="build-library-card">
                  <div className="build-library-card-info">
                    <ClassCrest className={item.className} ascendancy={item.ascendancy} size={30} />
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ display: "block" }}>{item.name}</strong>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {[
                          item.className,
                          item.ascendancy,
                          item.level ? `Nv ${item.level}` : null,
                          item.mainSkill,
                          `${item.passiveCount} passivas`,
                          `${item.slotCount} slots`
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                  </div>
                  <div className="build-library-card-actions">
                    <button
                      type="button"
                      className="btn primary"
                      disabled={busyId === item.id}
                      onClick={() => void handleLoad(item.id)}
                    >
                      Usar
                    </button>
                    <button
                      type="button"
                      className="btn build-btn-icon"
                      disabled={busyId === item.id}
                      onClick={() => void handleDuplicate(item.id)}
                    >
                      <CopyIcon size={13} />
                      Duplicar
                    </button>
                    <button
                      type="button"
                      className="btn build-btn-icon"
                      disabled={busyId === item.id}
                      aria-label={`Excluir ${item.name}`}
                      title="Excluir"
                      onClick={() => void handleDelete(item.id)}
                    >
                      <TrashIcon size={13} />
                    </button>
                  </div>
                </TuffInset>
              ))}
            </div>
          )}
        </TuffPanel>
      </TuffShell>
    </dialog>
  );
}
