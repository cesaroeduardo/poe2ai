import { getShortcutBindings, shortcutLabel } from "../shared/shortcuts";
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { POE2_REGEX_PRESETS, type RegexCategory } from "../shared/poe2-tools";
import type { CompanionSnapshot } from "../shared/types";
import { EmptyState } from "./EmptyState";
import { TuffSearchField } from "./FormControls";
import { Kbd, KeyCombo } from "./KeyHint";
import { StatusPill } from "./StatusPill";
import { TuffPanel, TuffShell, TuffShellHeader } from "./Surface";
import { SurfaceNotice } from "./SurfaceNotice";
import { playUiSound } from "./ui-sounds";
import "./quick-regex.css";

const CATEGORIES: Record<RegexCategory | "custom", string> = {
  vendor: "Vendor", waystone: "Waystone", stash: "Baú", tablet: "Tablet", class: "Build", custom: "Salva"
};
const DEFAULT_FAVS = ["boots-ms", "waystone-safe"];
type SavedRegex = { id: string; namePt: string; descPt: string; regex: string };

function readLibrary() {
  try {
    const favs: unknown = JSON.parse(localStorage.getItem("luminarch_regex_favs") ?? "null");
    const saved: unknown = JSON.parse(localStorage.getItem("luminarch_regex_custom") ?? "null");
    return {
      favIds: Array.isArray(favs) ? favs.filter((id): id is string => typeof id === "string") : DEFAULT_FAVS,
      customSaved: Array.isArray(saved) ? saved.filter((item): item is SavedRegex =>
        item && typeof item.id === "string" && typeof item.namePt === "string" && typeof item.regex === "string") : []
    };
  } catch {
    return { favIds: DEFAULT_FAVS, customSaved: [] as SavedRegex[] };
  }
}

export function RegexOverlay({ snapshot, onClose }: { snapshot: CompanionSnapshot; onClose?: () => void }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [library, setLibrary] = useState(readLibrary);
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const copying = useRef(false);
  const listId = useId();
  const shortcut = getShortcutBindings(snapshot.settings).quickRegex;
  const lang = snapshot.settings.gameLang === "pt" ? "pt" : "en";

  useEffect(() => {
    const activate = () => {
      setLibrary(readLibrary());
      inputRef.current?.focus({ preventScroll: true });
    };
    const syncFavorites = (e: StorageEvent) => {
      if (e.key === "luminarch_regex_favs" || e.key === "luminarch_regex_custom" || e.key === null) setLibrary(readLibrary());
    };
    activate();
    window.addEventListener("focus", activate);
    window.addEventListener("storage", syncFavorites);
    return () => {
      window.removeEventListener("focus", activate);
      window.removeEventListener("storage", syncFavorites);
    };
  }, []);

  useEffect(() => {
    if (onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        void window.luminarch.hideOverlay("regex");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const entries = useMemo(() => {
    const list = [
      ...library.customSaved.map(c => ({ id: c.id, name: c.namePt, description: typeof c.descPt === "string" ? c.descPt : "", value: c.regex, category: "custom" as const })),
      ...POE2_REGEX_PRESETS.map(p => ({ id: p.id, name: p.namePt, description: p.descPt, value: lang === "pt" ? p.pt : p.en, category: p.category }))
    ].map(entry => ({ ...entry, favorite: library.favIds.includes(entry.id) }));
    list.sort((a, b) => Number(b.favorite) - Number(a.favorite));
    const q = query.trim().toLowerCase();
    return q ? list.filter(entry => [entry.name, entry.description, entry.value, CATEGORIES[entry.category]]
      .some(value => value.toLowerCase().includes(q))) : list;
  }, [library, lang, query]);

  const active = Math.min(selected, Math.max(0, entries.length - 1));
  function updateQuery(value: string) {
    setQuery(value);
    setSelected(0);
    listRef.current?.scrollTo({ top: 0 });
  }

  function close() {
    if (onClose) onClose();
    else void window.luminarch.hideOverlay("regex");
  }

  async function pick(value: string) {
    if (copying.current) return;
    copying.current = true;
    setError(false);
    try {
      await window.luminarch.copyText(value);
      playUiSound("success");
      close();
    } catch {
      setError(true);
    } finally {
      copying.current = false;
    }
  }

  return (
    <div className={`quick-regex${onClose ? " quick-regex-preview" : ""}`}
      style={{ opacity: onClose ? 1 : snapshot.settings.overlayOpacity ?? 0.95 }}>
      <TuffShell className="quick-regex-shell">
        <TuffShellHeader title="Quick Regex" titleAddon={shortcut ? <KeyCombo keys={shortcutLabel(shortcut)} size="xs" /> : undefined}
          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16l-6 7v6l-4 2v-8z" /></svg>}
          aside={<button type="button" className="stg-close-btn quick-regex-close" onClick={close} aria-label="Fechar Quick Regex">×</button>}
        />
        <TuffPanel className="quick-regex-panel">
          <TuffSearchField inputRef={inputRef} compact role="combobox" aria-expanded={entries.length > 0}
            aria-autocomplete="list" aria-controls={listId} aria-activedescendant={entries.length ? `${listId}-${active}` : undefined}
            aria-label="Buscar no Quick Regex" placeholder="Buscar por nome, categoria ou regex…"
            onClear={() => updateQuery("")} value={query} onChange={e => updateQuery(e.target.value)}
            onKeyDown={e => {
              if (e.nativeEvent.isComposing || !entries.length) return;
              if (e.key === "Enter") {
                e.preventDefault();
                void pick(entries[active].value);
              } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                const index = Math.min(entries.length - 1, Math.max(0, active + (e.key === "ArrowDown" ? 1 : -1)));
                setSelected(index);
                const row = listRef.current?.children[index] as HTMLElement | undefined;
                row?.scrollIntoView({ block: "nearest" });
              }
            }}
          />
          {error && <SurfaceNotice tone="error" live>Não foi possível copiar a regex.</SurfaceNotice>}
          <div className="quick-regex-results">
            <div ref={listRef} id={listId} className="quick-regex-list" role="listbox" aria-label="Resultados de regex">
              {entries.map((entry, index) => (
                <button key={entry.id} id={`${listId}-${index}`} className="quick-regex-row"
                  type="button" role="option" aria-selected={index === active} tabIndex={-1} onClick={() => void pick(entry.value)}>
                  <span className="quick-regex-row-body">
                    <span className="quick-regex-name">
                      {entry.favorite && <span className="quick-regex-star" aria-label="Favorita">★</span>}
                      <span className="quick-regex-title">{entry.name}</span>
                      <StatusPill className="quick-regex-category" size="sm">{CATEGORIES[entry.category]}</StatusPill>
                    </span>
                    <code className="mono quick-regex-code">{entry.value}</code>
                  </span>
                  <span className="quick-regex-copy" aria-hidden="true">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10"/></svg>
                  </span>
                </button>
              ))}
            </div>
            {!entries.length && <EmptyState compact icon="search" title="Nenhuma regex encontrada" description="Tente outro termo de busca." />}
          </div>
          <div className="quick-regex-footer">
            <span><KeyCombo keys={["↑", "↓"]} size="xs" /> Navegar</span>
            <span><Kbd size="xs">Enter</Kbd> Copiar</span>
            <span><KeyCombo keys="Ctrl+V" size="xs" /> Colar no jogo</span>
          </div>
        </TuffPanel>
      </TuffShell>
    </div>
  );
}
