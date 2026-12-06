import React, { useEffect, useId, useMemo, useState } from "react";
import { EmptyState } from "./EmptyState";
import { searchCraftBases, type CraftBase } from "../shared/craft-bases";
import { TuffSearchField } from "./FormControls";
import "./craft-base-picker.css";

export function CraftBasePicker({ value, onSelect }: { value: string; onSelect: (base: CraftBase) => void }) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const options = useMemo(() => searchCraftBases(query), [query]);
  const active = open ? options[activeIndex] : undefined;

  useEffect(() => {
    if (active) document.getElementById(listId + "-" + activeIndex)?.scrollIntoView({ block: "nearest" });
  }, [active, activeIndex, listId]);

  function updateQuery(text: string) {
    setQuery(text);
    setActiveIndex(-1);
    setOpen(true);
  }

  function choose(option: CraftBase) {
    if (!option.category) return;
    onSelect(option);
    setOpen(false);
    setActiveIndex(-1);
  }

  return (
    <div className="craft-base-picker">
      <TuffSearchField
        role="combobox"
        aria-label="Base para simular"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={active ? listId + "-" + activeIndex : undefined}
        autoComplete="off"
        compact
        placeholder={open ? "Busque uma base em PT ou EN…" : "Buscar base do jogo…"}
        clearLabel="Limpar busca de bases"
        hideClear={!open}
        value={open ? query : value}
        onFocus={() => updateQuery("")}
        onClick={() => { if (!open) updateQuery(""); }}
        onBlur={() => setOpen(false)}
        onChange={(e) => updateQuery(e.target.value)}
        onClear={() => updateQuery("")}
        onKeyDown={(e) => {
          if (!open && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            updateQuery(e.key);
          } else if (e.key === "Escape" && open) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) {
              updateQuery("");
              setActiveIndex(0);
            } else if (options.length) {
              setActiveIndex(i => e.key === "ArrowDown" ? Math.min(i + 1, options.length - 1) : i < 0 ? options.length - 1 : Math.max(i - 1, 0));
            }
          } else if (e.key === "Enter" && open && (active ?? options[0])) {
            e.preventDefault();
            choose(active ?? options[0]);
          }
        }}
      />
      {open && (
        <div className="craft-base-menu" onMouseDown={(e) => e.preventDefault()}>
          <div className="craft-base-menu-hint">{query.trim() ? "Bases encontradas" : "Bases sugeridas · pesquise para ver mais"}</div>
          <div role="listbox" id={listId} aria-label="Bases do jogo" className="craft-base-options">
            {options.length === 0 && <EmptyState compact icon="search" title="Nenhuma base encontrada"/>}
            {options.map((option, i) => (
              <div key={option.name} id={listId + "-" + i} role="option"
                aria-selected={option.name === value}
                aria-disabled={option.category ? undefined : true}
                data-highlighted={i === activeIndex ? "true" : undefined}
                className="craft-base-option"
                onClick={() => choose(option)}
              >
                <span className="craft-base-label">
                  <span>{option.namePt}</span>
                  {option.name !== option.namePt && <small>{option.name}</small>}
                </span>
                <span className="craft-base-group">{option.category ? option.group : "Sem simulação"}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
