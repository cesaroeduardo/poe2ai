import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  clampOverview,
  overviewRows,
  parseOverviewLayout,
  type BuildOverviewLayout,
  type OverviewPanel
} from "../shared/build-overview-layout";
import type { CompanionSlot, ImportedDotBuild } from "../shared/types";
import { BuildGearMatch } from "./BuildGearMatch";
import { FileTextIcon, GitBranchIcon, MaximizeIcon, MinimizeIcon, ShieldIcon, SparklesIcon } from "./BuildIcons";
import { BuildSkillsEditor } from "./BuildSkillsEditor";
import { BuildPassives } from "./BuildViews";

const LAYOUT_KEY = "luminarch.buildOverviewLayout";

function readLayout(): BuildOverviewLayout {
  try { return parseOverviewLayout(window.sessionStorage.getItem(LAYOUT_KEY)); } catch { return parseOverviewLayout(null); }
}

const TITLES: Record<OverviewPanel, string> = { gear: "Equipamento", skills: "Skills e gemas", tree: "Árvore de passivas", notes: "Notas" };
const ICONS: Record<OverviewPanel, React.ReactNode> = {
  gear: <ShieldIcon size={13} />, skills: <SparklesIcon size={13} />, tree: <GitBranchIcon size={13} />, notes: <FileTextIcon size={13} />
};

/**
 * Build overview: gear, skills and the passive tree side by side, notes optional. No comparison
 * with equipped gear. Reuses the same editors as the tabs, so edits land in the same draft.
 */
export function BuildOverview({ build, spiritPool, notes, onChange, onEditSlot, onClearSlot, onTreeAttributes }: {
  build: ImportedDotBuild;
  spiritPool: number;
  /** The notes editor, shared with the Notas tab. */
  notes: React.ReactNode;
  onChange: (updater: (current: ImportedDotBuild) => ImportedDotBuild) => void;
  onEditSlot: (slot: CompanionSlot) => void;
  onClearSlot: (slot: CompanionSlot) => void;
  onTreeAttributes: (attrs: { str: number; dex: number; int: number }) => void;
}) {
  const [layout, setLayoutState] = useState<BuildOverviewLayout>(readLayout);
  const setLayout = useCallback((update: (current: BuildOverviewLayout) => BuildOverviewLayout) => {
    setLayoutState(current => {
      const next = update(current);
      try { window.sessionStorage.setItem(LAYOUT_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
      return next;
    });
  }, []);
  const root = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLDivElement>(null);
  const rows = overviewRows(layout);
  const gearPanel = useRef<HTMLElement>(null);
  const max = layout.maximized;

  // Esc leaves a maximized panel.
  useEffect(() => {
    if (!max) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !event.defaultPrevented) setLayout(l => ({ ...l, maximized: null })); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [max, setLayout]);

  function panel(id: OverviewPanel, body: React.ReactNode, extra?: React.ReactNode, style?: React.CSSProperties) {
    // Hidden panels stay mounted, so maximizing never drops the tree's pending changes or scroll.
    const isMax = max === id;
    const hidden = Boolean(max && !isMax);
    return <section ref={id === "gear" ? gearPanel : undefined} className={`build-overview-panel is-${id}${isMax ? " is-maximized" : ""}${hidden ? " is-hidden" : ""}`} hidden={hidden} style={isMax ? undefined : style} aria-label={TITLES[id]}>
      <header className="build-overview-panel-head">
        <span className="build-overview-panel-title">{ICONS[id]}{TITLES[id]}</span>
        <span className="build-overview-panel-actions">
          {extra}
          <button type="button" className="stg-close-btn" title={isMax ? "Restaurar painel (Esc)" : "Maximizar painel"}
            aria-label={isMax ? `Restaurar ${TITLES[id]}` : `Maximizar ${TITLES[id]}`} aria-pressed={isMax}
            onClick={() => setLayout(l => ({ ...l, maximized: isMax ? null : id }))}>
            {isMax ? <MinimizeIcon size={13} /> : <MaximizeIcon size={13} />}
          </button>
        </span>
      </header>
      <div className="build-overview-panel-body">{body}</div>
    </section>;
  }

  /** Drag (or arrow keys) on a splitter changes one size, as a % of its container. */
  function splitter(key: "left" | "gear" | "notesSize", orientation: "vertical" | "horizontal", value: number, label: string) {
    const container = () => (key === "left" ? root.current : left.current)?.getBoundingClientRect();
    const toValue = (clientX: number, clientY: number) => {
      const rect = container();
      if (!rect) return value;
      if (key === "left") return ((clientX - rect.left) / rect.width) * 100;
      if (key === "gear") return ((clientY - rect.top + (left.current?.scrollTop ?? 0)) / rect.height) * 100;
      return ((rect.bottom - clientY) / rect.height) * 100;
    };
    return <div className={`build-overview-splitter is-${orientation}`} role="separator" tabIndex={0}
      aria-orientation={orientation} aria-label={label} aria-valuenow={Math.round(value)}
      onPointerDown={event => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const next = clampOverview(key, toValue(event.clientX, event.clientY));
        setLayout(l => ({ ...l, [key]: next, ...(key === "gear" ? { gearManual: true } : {}) }));
      }}
      onDoubleClick={() => setLayout(l => ({ ...l, [key]: parseOverviewLayout(null)[key], ...(key === "gear" ? { gearManual: false } : {}) }))}
      onKeyDown={event => {
        const grow = key === "notesSize" ? ["ArrowUp", "ArrowLeft"] : ["ArrowRight", "ArrowDown"];
        const shrink = key === "notesSize" ? ["ArrowDown", "ArrowRight"] : ["ArrowLeft", "ArrowUp"];
        const delta = grow.includes(event.key) ? 2 : shrink.includes(event.key) ? -2 : 0;
        if (!delta) return;
        event.preventDefault();
        const actualGear = gearPanel.current && left.current?.clientHeight
          ? (gearPanel.current.offsetHeight / left.current.clientHeight) * 100 : value;
        setLayout(l => ({ ...l, [key]: clampOverview(key, (key === "gear" ? actualGear : l[key]) + delta), ...(key === "gear" ? { gearManual: true } : {}) }));
      }} />;
  }

  const notesToggle = <button type="button" className={`btn build-btn-icon build-overview-notes-toggle${layout.notes ? " is-active" : ""}`}
    aria-pressed={layout.notes} onClick={() => setLayout(l => ({ ...l, notes: !l.notes, maximized: l.maximized === "notes" ? null : l.maximized }))}>
    <FileTextIcon size={13} />{layout.notes ? "Ocultar notas" : "Mostrar notas"}
  </button>;

  const leftVisible = !max || max === "gear" || max === "skills" || max === "notes";

  return <div className={`build-overview${max ? " has-maximized" : ""}`} ref={root}>
    <div className={`build-overview-left${leftVisible ? "" : " is-hidden"}`} hidden={!leftVisible} ref={left} style={max ? undefined : { flexBasis: `${layout.left}%` }}>
      {panel("gear", <BuildGearMatch build={build} gear={{}} compare={false} onEditSlot={onEditSlot} onClearSlot={onClearSlot} />,
        notesToggle, layout.gearManual ? { minHeight: `${rows.gear}%` } : undefined)}
      {!max && splitter("gear", "horizontal", layout.gear, "Redimensionar equipamento e skills")}
      {panel("skills", <BuildSkillsEditor build={build} spiritPool={spiritPool} onChange={onChange} />, undefined, { flexBasis: 0 })}
      {layout.notes && <>
        {!max && splitter("notesSize", "horizontal", layout.notesSize, "Redimensionar notas")}
        {panel("notes", notes, undefined, { flexBasis: `${rows.notes}%` })}
      </>}
    </div>
    {!max && splitter("left", "vertical", layout.left, "Redimensionar colunas")}
    {panel("tree",
      <div className="build-overview-tree"><BuildPassives build={build} onChange={onChange} onTreeAttributes={onTreeAttributes} /></div>)}
  </div>;
}
