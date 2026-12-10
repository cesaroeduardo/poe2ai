import React, { useEffect, useId, useRef, useState } from "react";
import type { CompanionCharacter } from "../shared/types";
import { TrashIcon } from "./BuildIcons";
import { SurfaceNotice } from "./SurfaceNotice";
import { TuffPanel, TuffShell, TuffShellHeader } from "./Surface";

export function CharacterDeleteDialog({
  character,
  onClose,
  onDeleted
}: {
  character: CompanionCharacter;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    if (!panel.open) panel.showModal();
    cancel.current?.focus();
    return () => { if (panel.open) panel.close(); };
  }, []);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await window.luminarch.deleteCharacter(character.id);
      if (!result.ok) {
        setError(result.error ?? "Não foi possível excluir o personagem.");
        return;
      }
      onDeleted();
    } catch {
      setError("Não foi possível excluir o personagem.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      className="character-build-dialog char-delete-dialog"
      ref={dialog}
      aria-label="Excluir personagem"
      aria-describedby={id}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <TuffShell>
        <TuffShellHeader icon={<TrashIcon size={16} />} title="Excluir personagem?" />
        <TuffPanel>
          <p id={id}>Excluir <strong>{character.name}</strong> do Luminarch Companion? Isso não exclui o personagem do Path of Exile 2.</p>
          {error && <SurfaceNotice tone="error" live>{error}</SurfaceNotice>}
          <div className="row char-delete-actions">
            <button ref={cancel} className="btn" type="button" disabled={busy} onClick={onClose}>Cancelar</button>
            <button className="btn danger" type="button" disabled={busy} onClick={() => void confirm()}>
              {busy ? "Excluindo…" : "Excluir personagem"}
            </button>
          </div>
        </TuffPanel>
      </TuffShell>
    </dialog>
  );
}
