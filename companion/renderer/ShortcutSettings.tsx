import React, { useEffect, useState } from "react";
import type { CompanionSettings } from "../shared/types";
import {
  getShortcutBindings, keyboardAccelerator, shortcutLabel, SHORTCUTS,
  validateShortcutBindings, type ShortcutBindings, type ShortcutId
} from "../shared/shortcuts";
import { KeyCombo } from "./KeyHint";
import { SurfaceNotice } from "./SurfaceNotice";
import "./shortcut-settings.css";

export function ShortcutSettings({ settings }: { settings: CompanionSettings }) {
  const bindings = getShortcutBindings(settings);
  const [editing, setEditing] = useState<ShortcutId | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  useEffect(() => () => { void window.luminarch.setShortcutCapture(false); }, []);

  function closeCapture() {
    setEditing(null);
    void window.luminarch.setShortcutCapture(false);
  }

  async function startCapture(id: ShortcutId) {
    setMessage(null);
    await window.luminarch.setShortcutCapture(true);
    setEditing(id);
  }

  async function save(next: ShortcutBindings) {
    setSaving(true);
    try {
      const checked = validateShortcutBindings(next);
      await window.luminarch.updateSettings({ shortcutBindings: checked });
      closeCapture();
      setMessage({ text: "Atalhos atualizados.", error: false });
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      setMessage({ text: text.replace(/^Error invoking remote method .*?: Error: /, ""), error: true });
    } finally {
      setSaving(false);
    }
  }

  function record(event: React.KeyboardEvent<HTMLInputElement>, id: ShortcutId) {
    if (event.key === "Tab" && !event.ctrlKey && !event.altKey && !event.metaKey) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Escape") {
      closeCapture();
      return;
    }
    if (saving || event.repeat || ["Shift", "Control", "Alt", "Meta", "AltGraph"].includes(event.key)) return;
    const key = keyboardAccelerator(event);
    if (!key) {
      setMessage({ text: "Pressione uma tecla de função (como F6) ou combine outra tecla com Ctrl, Alt ou a tecla do sistema.", error: true });
      return;
    }
    void save({ ...bindings, [id]: key });
  }

  return (
    <div className="stg-stack stg-shortcut-settings">
      {message && <SurfaceNotice tone={message.error ? "error" : "success"} compact live>{message.text}</SurfaceNotice>}
      <div className="stg-group-card">
        {SHORTCUTS.map(({ id, title, description }, index) => (
          <React.Fragment key={id}>
            {index > 0 && <div className="stg-divider" />}
            <div className="stg-row stg-shortcut-row">
              <div className="stg-row-info">
                <div className="stg-row-title">{title}</div>
                <div className="stg-row-desc">{description}</div>
              </div>
              <div className="stg-shortcut-actions">
                {editing === id ? (
                  <input
                    autoFocus readOnly value="" className="stg-shortcut-capture"
                    aria-label={`Nova combinação: ${title}`} placeholder={saving ? "Salvando…" : "Pressione as teclas"}
                    onKeyDown={(event) => record(event, id)}
                    onBlur={closeCapture}
                  />
                ) : (
                  <button type="button" className="btn" disabled={saving}
                    aria-label={`Alterar atalho: ${title}`} onClick={() => void startCapture(id)}>
                    {bindings[id] ? <KeyCombo keys={shortcutLabel(bindings[id]!)} size="xs" /> : "Sem atalho"}
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                      <path d="m14 5 5 5M4 20l4-.8L20 7a2 2 0 0 0-3-3L5 16z" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                )}
                {bindings[id] && editing !== id && (
                  <button type="button" className="btn stg-shortcut-remove" disabled={saving}
                    aria-label={`Remover atalho: ${title}`} title="Remover atalho"
                    onClick={() => void save({ ...bindings, [id]: null })}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" /></svg>
                  </button>
                )}
              </div>
            </div>
          </React.Fragment>
        ))}
        <div className="stg-divider" />
        <button type="button" className="btn" disabled={saving} onClick={() => void save(getShortcutBindings({}))}>
          Restaurar padrões
        </button>
      </div>
      <div className="stg-group-card">
        <div className="stg-row stg-shortcut-row">
          <div className="stg-row-info">
            <div className="stg-row-title">Copiar detalhes do item no PoE2</div>
            <div className="stg-row-desc">É um atalho do jogo. O Companion recebe o item copiado, mas não muda as teclas do PoE2.</div>
          </div>
          <KeyCombo keys="Ctrl+Alt+C" size="xs" />
        </div>
      </div>
    </div>
  );
}
