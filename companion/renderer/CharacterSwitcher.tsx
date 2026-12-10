import React, { useEffect, useId, useRef, useState } from "react";
import type { CompanionCharacter } from "../shared/types";
import { ClassCrest } from "./ClassCrest";
import { TrashIcon } from "./BuildIcons";
import { windowContentTop } from "./window-content-bounds";
import "./character-switcher.css";

export function CharacterSwitcher({
  characters,
  onSelect,
  onDelete,
  onError
}: {
  characters: CompanionCharacter[];
  onSelect: (id: string) => Promise<{ ok: boolean }>;
  onDelete: (character: CompanionCharacter) => void;
  onError: () => void;
}) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<string | null>(null);

  const position = React.useCallback(() => {
    const trigger = triggerRef.current;
    const panel = panelRef.current;
    if (!trigger || !panel || !panel.matches(":popover-open")) return;
    const anchor = trigger.getBoundingClientRect();
    const safeTop = windowContentTop(document) + 8;
    const bottom = document.documentElement.clientHeight - 8;
    if (anchor.bottom < safeTop || anchor.top > bottom) {
      panel.hidePopover();
      return;
    }
    const gap = 7;
    const roomBelow = Math.max(0, bottom - anchor.bottom - gap);
    const roomAbove = Math.max(0, anchor.top - safeTop - gap);
    const above = roomBelow < Math.min(panel.scrollHeight + 2, 330) && roomAbove > roomBelow;
    const height = Math.min(330, above ? roomAbove : roomBelow);
    panel.style.maxHeight = height + "px";
    panel.style.left = Math.max(8, Math.min(anchor.right - panel.offsetWidth, document.documentElement.clientWidth - panel.offsetWidth - 8)) + "px";
    panel.style.top = Math.max(safeTop, above ? anchor.top - gap - panel.offsetHeight : anchor.bottom + gap) + "px";
  }, []);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const sync = () => setOpen(panel.matches(":popover-open"));
    panel.addEventListener("toggle", sync);
    return () => panel.removeEventListener("toggle", sync);
  }, [characters.length]);

  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [open, position]);

  async function select(id: string) {
    if (pending) return;
    setPending(id);
    try {
      const result = await onSelect(id);
      if (!result.ok) { onError(); return; }
      panelRef.current?.hidePopover();
      triggerRef.current?.focus({ preventScroll: true });
    } catch {
      onError();
    } finally {
      setPending(null);
    }
  }

  if (!characters.length) return null;
  return <>
    <button ref={triggerRef} type="button" className="icon-btn char-switch-trigger"
      title="Trocar personagem" aria-label="Trocar personagem" aria-haspopup="dialog"
      aria-expanded={open} aria-controls={id} popoverTarget={id}
      onClick={(event) => {
        event.preventDefault();
        const panel = panelRef.current;
        if (!panel) return;
        if (panel.matches(":popover-open")) { panel.hidePopover(); return; }
        (panel as HTMLElement & { showPopover(options: { source: HTMLElement }): void }).showPopover({ source: event.currentTarget });
        position();
        panel.querySelector("button")?.focus({ preventScroll: true });
      }}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 7h15m-4-4 4 4-4 4m5 6H5m4-4-4 4 4 4" />
      </svg>
    </button>
    <div ref={panelRef} id={id} popover="auto" role="dialog" aria-label="Trocar personagem"
      className="char-switch-popover">
      <div className="char-switch-heading">Outros personagens</div>
      {characters.map((character) => (
        <div key={character.id} className="char-switch-row">
          <button type="button" className="char-switch-card" disabled={pending !== null}
          onClick={() => void select(character.id)}>
          <ClassCrest className={character.class} ascendancy={character.ascendancy} size={34} />
          <span>
            <strong>{character.name}</strong>
            <small>{[character.ascendancy || character.class, character.level != null ? "Nv. " + character.level : null].filter(Boolean).join(" · ")}</small>
          </span>
          </button>
          <button type="button" className="btn danger char-delete-icon char-delete-from-card"
            aria-label={`Excluir ${character.name}`} title="Excluir personagem" aria-haspopup="dialog"
            disabled={pending !== null}
            onClick={() => {
              panelRef.current?.hidePopover();
              triggerRef.current?.focus({ preventScroll: true });
              onDelete(character);
            }}>
            <TrashIcon />
          </button>
        </div>
      ))}
    </div>
  </>;
}
