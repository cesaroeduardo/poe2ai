import { RefreshActionButton } from "./RefreshActionButton";
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { SurfaceNotice } from "./SurfaceNotice";
import { EmptyState } from "./EmptyState";
import { TuffRange, TuffSearchField, TuffSwitch } from "./FormControls";
import { flushSync } from "react-dom";
import type { CompanionSettings, CompanionSnapshot } from "../shared/types";
import { playUiSound } from "./ui-sounds";
import { KeyCombo } from "./KeyHint";
import { ShortcutSettings } from "./ShortcutSettings";
import "./chart-settings.css";
import { getShortcutBindings, shortcutLabel } from "../shared/shortcuts";
import { HudOverlay } from "./OverlayRoot";
import { RegexOverlay } from "./RegexOverlay";
import { HUD_ANCHORS, nearestHudTarget, type HudAnchor } from "../shared/overlay-snap";

type SettingsDialogProps = {
  open: boolean;
  snapshot: CompanionSnapshot;
  onClose: () => void;
};

type ChartMode = NonNullable<CompanionSettings["homeChartsMode"]>;

function ChartModeIcon({ mode }: { mode: ChartMode }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {mode === "auto" ? <><path d="M20 7h-5V2M4 17h5v5" /><path d="M20 7a9 9 0 0 0-15-1M4 17a9 9 0 0 0 15 1" /></>
        : mode === "campaign" ? <><path d="M12 6c-3-2-6-2-9-1v13c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Z" /><path d="M12 6v13" /></>
        : <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6ZM9 3v15m6-12v15" /></>}
    </svg>
  );
}

type SectionId = "game" | "overlays" | "charts" | "sync" | "window" | "shortcuts" | "account" | "about";

type SectionDef = {
  id: SectionId;
  group: string;
  label: string;
  subtitle: string;
  keywords: string;
};

// TrueDiv SettingsModal v1.2 uses a monitor frame and a dashed drop target.
function HudPositionIcon({ anchor }: { anchor: HudAnchor }) {
  const x = anchor.endsWith("left") ? 5 : anchor.endsWith("right") ? 22 : 13.5;
  const y = anchor.startsWith("top") ? 5 : 14;

  return (
    <svg className="stg-anchor-icon" width="38" height="24" viewBox="0 0 38 24" aria-hidden="true" focusable="false">
      <rect className="stg-anchor-icon-screen" x="1" y="1" width="36" height="22" rx="4" />
      <rect className="stg-anchor-icon-target" x={x} y={y} width="11" height="5" rx="1.25" />
    </svg>
  );
}

const HUD_ANCHOR_LABELS: Record<HudAnchor, string> = {
  "top-left": "Topo esquerdo",
  "top-center": "Topo central",
  "top-right": "Topo direito",
  "bottom-left": "Base esquerda",
  "bottom-center": "Base central",
  "bottom-right": "Base direita"
};

const SECTIONS: SectionDef[] = [
  {
    id: "overlays",
    group: "Jogo",
    label: "Overlays",
    subtitle: "HUD de Tempo de Mapa, Quick Regex e alertas de item ou Waystone.",
    keywords: "overlay hud mapa timer regex alt r popup waystone price check opacidade travar arrastar click through"
  },
  {
    id: "game",
    group: "Jogo",
    label: "Idioma",
    subtitle: "Caminho do log do Path of Exile 2 e idioma dos itens copiados.",
    keywords: "client txt log pasta arquivo caminho detectar idioma portugues ingles auto jogo poe2"
  },
  {
    id: "charts",
    group: "Jogo",
    label: "Gráficos",
    subtitle: "Escolha quais gráficos aparecem na aba Geral.",
    keywords: "graficos gráficos campanha endgame atlas mapas estatisticas geral automatico"
  },
  {
    id: "sync",
    group: "Dados",
    label: "Sincronização",
    subtitle: "Controle o que é enviado ao servidor Luminarch e ao MCP.",
    keywords: "sincronizacao sync historico areas mapas mortes death outbox fila nuvem mcp"
  },
  {
    id: "window",
    group: "Aplicativo",
    label: "Janela & Som",
    subtitle: "Comportamento ao fechar a janela, System Tray e sons da interface.",
    keywords: "janela bandeja system tray minimizar fechar segundo plano background som audio mute silenciar clique efeitos sonoros"
  },
  {
    id: "shortcuts",
    group: "Aplicativo",
    label: "Atalhos",
    subtitle: "Mude ou remova os atalhos de teclado do Companion.",
    keywords: "atalhos teclado teclas hotkeys shortcut bandeja tray minimizar maximizar restaurar alt regex comparador overlay hud caps lock"
  },
  {
    id: "account",
    group: "Conexão",
    label: "Conta",
    subtitle: "Status do dispositivo conectado e acesso ao dashboard web.",
    keywords: "conta email dashboard desvincular sair conectado"
  },
  {
    id: "about",
    group: "Sobre",
    label: "Sobre o Luminarch",
    subtitle: "Versão, atualizações e informações do Luminarch.",
    keywords: "sobre about versao atualizar atualizacao atualizacoes update release baixar projeto github site mcp prompt copiar twitter x reidophotoshops buy me a coffee cafe apoio"
  }
];

function SectionIcon({ id }: { id: SectionId }) {
  const props = {
    width: 15,
    height: 15,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const
  };
  switch (id) {
    case "game":
      return (
        <svg {...props}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="8" y1="13" x2="16" y2="13" />
          <line x1="8" y1="17" x2="13" y2="17" />
        </svg>
      );
    case "overlays":
      return (
        <svg {...props}>
          <rect x="2" y="3" width="20" height="14" rx="2" />
          <rect x="6" y="7" width="8" height="4" rx="1" />
          <line x1="8" y1="21" x2="16" y2="21" />
        </svg>
      );
    case "charts":
      return <svg {...props}><path d="M3 3v18h18M8 17v-5m5 5V7m5 10v-8" /></svg>;
    case "sync":
      return (
        <svg {...props}>
          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
          <path d="M16 16h5v5" />
        </svg>
      );
    case "shortcuts":
      return <svg {...props}><rect x="2.5" y="5" width="19" height="14" rx="2" /><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 12.5h.01M10 12.5h.01M14 12.5h.01M18 12.5h.01M8 16h8" /></svg>;
    case "window":
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="14" rx="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="18" x2="12" y2="21" />
        </svg>
      );
    case "account":
      return (
        <svg {...props}>
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    case "about":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
      );
  }
}

function ToggleSwitch({
  checked,
  label,
  description,
  onChange
}: {
  checked: boolean;
  label: React.ReactNode;
  description: React.ReactNode;
  onChange: (next: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="stg-row">
      <div className="stg-row-info">
        <div className="stg-row-title" id={id}>{label}</div>
        <div className="stg-row-desc" id={id + "-description"}>{description}</div>
      </div>
      <TuffSwitch
        checked={checked}
        aria-labelledby={id}
        aria-describedby={id + "-description"}
        onCheckedChange={(next) => {
          playUiSound(next ? "toggleOn" : "toggleOff");
          onChange(next);
        }}
      />
    </div>
  );
}

const LANG_OPTIONS: Array<{ value: CompanionSettings["gameLang"]; title: string; sub: string }> = [
  { value: "auto", title: "Automático", sub: "Detecta PT ou EN" },
  { value: "pt", title: "Português", sub: "Cliente PT-BR" },
  { value: "en", title: "Inglês", sub: "Cliente EN" }
];

const CHART_OPTIONS: Array<{ value: ChartMode; title: string; sub: string }> = [
  { value: "auto", title: "Automático", sub: "Mostra Endgame após o primeiro mapa do Atlas registrado" },
  { value: "campaign", title: "Campanha", sub: "Mostra tempo e mortes por ato" },
  { value: "endgame", title: "Endgame", sub: "Mostra o ritmo e a duração dos mapas" }
];

export function SettingsDialog({ open, snapshot, onClose }: SettingsDialogProps) {
  const chartModeGroupId = useId();
  const [activeSection, setActiveSection] = useState<SectionId>("overlays");
  const [query, setQuery] = useState("");
  const [copiedAbout, setCopiedAbout] = useState<"prompt" | "mcp" | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const previewStageRef = useRef<HTMLDivElement | null>(null);
  const previewHudRef = useRef<HTMLDivElement | null>(null);
  const previewDragCleanup = useRef<(() => void) | null>(null);
  const previewAnimation = useRef<Animation | null>(null);
  const [pendingAnchor, setPendingAnchor] = useState<HudAnchor | null>(null);
  const [showRegexTest, setShowRegexTest] = useState(false);
  const [hudTestMode, setHudTestMode] = useState<"map" | "campaign">("map");
  const isCampaignPreview = hudTestMode === "campaign";
  const previewArea = isCampaignPreview ? {
    areaId: "g1_2", nameEn: "Clearfell", namePt: "Clearfell", act: 1, areaLevel: 2
  } : {
    areaId: "preview-map", nameEn: "Example map", namePt: "Mapa de exemplo", act: null, areaLevel: 79
  };
  const hudPreview: CompanionSnapshot = {
    ...snapshot,
    lastArea: { ...previewArea, observedAt: snapshot.lastArea?.observedAt ?? "" },
    sessionStats: {
      ...snapshot.sessionStats,
      inMap: !isCampaignPreview,
      currentAreaName: previewArea.namePt,
      currentZoneSec: 134,
      mapsCompleted: 3,
      avgMapSec: 186,
      mapsPerHour: 19.4,
      totalDeaths: 0
    }
  };
  const shownAnchor = pendingAnchor ?? snapshot.settings.overlayHudAnchor ?? "top-center";

  useEffect(() => {
    if (pendingAnchor && pendingAnchor === snapshot.settings.overlayHudAnchor) setPendingAnchor(null);
  }, [pendingAnchor, snapshot.settings.overlayHudAnchor]);

  useEffect(() => {
    if (!open || activeSection !== "overlays") setShowRegexTest(false);
    return () => {
      previewDragCleanup.current?.();
      previewAnimation.current?.cancel();
    };
  }, [open, activeSection]);

  function startPreviewDrag(event: React.PointerEvent<HTMLDivElement>) {
    const stage = previewStageRef.current;
    const hud = previewHudRef.current;
    if (event.button !== 0 || previewDragCleanup.current || !stage || !hud || showRegexTest) return;
    event.preventDefault();
    const { pointerId, clientX, clientY } = event;
    const start = hud.getBoundingClientRect();
    previewAnimation.current?.cancel();
    const rest = hud.getBoundingClientRect();
    const stageBounds = stage.getBoundingClientRect();
    const dots = HUD_ANCHORS.flatMap((anchor) => {
      const dot = stage.querySelector<HTMLButtonElement>(`[data-hud-anchor="${anchor}"]`);
      if (!dot) return [];
      const rect = dot.getBoundingClientRect();
      return [{ anchor, dot, point: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } }];
    });
    let pointer = { x: clientX, y: clientY };
    let frame = 0;
    let highlighted: (typeof dots)[number] | undefined;

    function positionHud() {
      const x = start.left - rest.left + pointer.x - clientX;
      const y = start.top - rest.top + pointer.y - clientY;
      const insideX = Math.max(stageBounds.left + 4 - rest.left, Math.min(x, stageBounds.right - 4 - rest.right));
      const insideY = Math.max(stageBounds.top + 4 - rest.top, Math.min(y, stageBounds.bottom - 4 - rest.bottom));
      hud!.style.translate = `${insideX}px ${insideY}px`;
    }

    function paint() {
      frame = 0;
      positionHud();
      const hit = nearestHudTarget(pointer, dots);
      const next = dots.find(({ anchor }) => anchor === hit?.anchor);
      if (!next || next === highlighted) return;
      // Hold the target through small movements near the boundary between points.
      if (highlighted &&
          Math.hypot(next.point.x - pointer.x, next.point.y - pointer.y) + 14 >=
            Math.hypot(highlighted.point.x - pointer.x, highlighted.point.y - pointer.y)) return;
      highlighted?.dot.removeAttribute("data-drop-target");
      next.dot.setAttribute("data-drop-target", "");
      highlighted = next;
    }

    function move(next: PointerEvent) {
      if (next.pointerId !== pointerId) return;
      pointer = { x: next.clientX, y: next.clientY };
      if (!frame) frame = requestAnimationFrame(paint);
    }

    function release(next: PointerEvent) {
      if (next.pointerId !== pointerId) return;
      pointer = { x: next.clientX, y: next.clientY };
      const didDrag = Math.hypot(pointer.x - clientX, pointer.y - clientY) > 4;
      if (didDrag) {
        cancelAnimationFrame(frame);
        paint();
      }
      const from = hud!.getBoundingClientRect();
      const anchor = next.type === "pointerup" && didDrag
        ? (highlighted ?? nearestHudTarget(pointer, dots))?.anchor
        : undefined;
      cleanup();
      if (anchor) {
        flushSync(() => setPendingAnchor(anchor));
        void window.luminarch.updateSettings({ overlayHudAnchor: anchor, overlayHudPos: null })
          .catch(() => setPendingAnchor((current) => current === anchor ? null : current));
      }
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const to = hud!.getBoundingClientRect();
        const dx = from.left - to.left;
        const dy = from.top - to.top;
        if (Math.hypot(dx, dy) > 1) {
          previewAnimation.current = hud!.animate(
            [{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }],
            { duration: 200, easing: "cubic-bezier(0.2, 0.75, 0.25, 1)" }
          );
        }
      }
    }

    function cleanup() {
      cancelAnimationFrame(frame);
      hud!.style.removeProperty("translate");
      stage!.classList.remove("is-dragging");
      highlighted?.dot.removeAttribute("data-drop-target");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("blur", cleanup);
      previewDragCleanup.current = null;
    }

    stage.classList.add("is-dragging");
    positionHud();
    previewDragCleanup.current = cleanup;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", cleanup);
  }

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (showRegexTest) setShowRegexTest(false);
        else onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, showRegexTest]);

  const normalizedQuery = query
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const filteredSections = useMemo(() => {
    if (!normalizedQuery) return SECTIONS;
    return SECTIONS.filter((s) => {
      const hay = `${s.group} ${s.label} ${s.subtitle} ${s.keywords}`
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      return normalizedQuery.split(/\s+/).every((word) => hay.includes(word));
    });
  }, [normalizedQuery]);

  useEffect(() => {
    if (filteredSections.length > 0 && !filteredSections.some((s) => s.id === activeSection)) {
      setActiveSection(filteredSections[0].id);
    }
  }, [filteredSections, activeSection]);

  if (!open) return null;

  const { settings, logStatus, linkStatus, syncStatus, updateStatus } = snapshot;
  const currentSection = filteredSections.find((s) => s.id === activeSection) ?? filteredSections[0] ?? null;

  const groups = Array.from(new Set(filteredSections.map((s) => s.group)));

  return (
    <div className="stg-backdrop" onClick={onClose}>
      <div
        className="stg-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Configurações"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sidebar esquerda (estilo macOS / TrueDiv v1.2) */}
        <aside className="stg-sidebar">
          <div className="stg-sidebar-head">
            <h2 className="stg-title">Configurações</h2>
          </div>

          <TuffSearchField
            inputRef={searchRef}
            compact
            aria-label="Buscar ajuste"
            placeholder="Buscar ajuste..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery("")}
          />

          <nav className="stg-nav">
            {groups.map((group) => (
              <div key={group} className="stg-nav-group">
                <div className="stg-nav-group-label">{group}</div>
                {filteredSections
                  .filter((s) => s.group === group)
                  .map((sec) => (
                    <button
                      key={sec.id}
                      type="button"
                      className={`stg-nav-item ${currentSection?.id === sec.id ? "active" : ""}`}
                      onClick={() => setActiveSection(sec.id)}
                    >
                      <SectionIcon id={sec.id} />
                      <span>{sec.label}</span>
                    </button>
                  ))}
              </div>
            ))}
          </nav>
        </aside>

        {/* Painel principal direito */}
        <div className="stg-main">
          <header className="stg-main-head">
            <div style={{ minWidth: 0 }}>
              {currentSection ? (
                <p className="stg-section-sub">{currentSection.subtitle}</p>
              ) : (
                <p className="stg-section-sub">Sem resultados para a busca.</p>
              )}
            </div>
            <button type="button" className="stg-close-btn" title="Fechar (Esc)" onClick={onClose}>
              ×
            </button>
          </header>

          <div className="stg-main-body">
            {!currentSection && (
              <EmptyState icon="search" title="Nenhuma configuração encontrada"
                description={<>Sem resultados para “{query}”.</>}
                action={{ label: "Limpar busca", onClick: () => { setQuery(""); searchRef.current?.focus(); } }}/>
            )}

            {currentSection?.id === "game" && (
              <div className="stg-stack">
                <div className="stg-group-card">
                  <div className="stg-row">
                    <div className="stg-row-info">
                      <div className="stg-row-title">Arquivo Client.txt</div>
                      <div className="stg-row-desc">
                        Lido apenas localmente para detectar troca de áreas, nível e mortes.
                      </div>
                    </div>
                    <span className={`badge ${logStatus.ok ? "ok" : "err"}`}>
                      {logStatus.ok ? "Conectado" : "Não encontrado"}
                    </span>
                  </div>
                  {logStatus.file && <div className="stg-code-box mono">{logStatus.file}</div>}
                  <div className="row" style={{ marginTop: 8 }}>
                    <button type="button" className="btn primary" onClick={() => void window.luminarch.detectClientLog()}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                      </svg>
                      <span>Detectar automaticamente</span>
                    </button>
                    <button type="button" className="btn" onClick={() => void window.luminarch.pickClientLog()}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                      </svg>
                      <span>Escolher arquivo...</span>
                    </button>
                  </div>
                </div>

                <div className="stg-group-card">
                  <div className="stg-row-title" style={{ marginBottom: 4 }}>
                    Idioma do jogo
                  </div>
                  <div className="stg-row-desc" style={{ marginBottom: 10 }}>
                    Usado no parser de itens (`Ctrl+Alt+C`), Waystones e presets de Regex.
                  </div>
                  <div className="stg-visual-grid">
                    {LANG_OPTIONS.map((opt) => {
                      const active = settings.gameLang === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          className={`stg-visual-card ${active ? "active" : ""}`}
                          onClick={() => void window.luminarch.updateSettings({ gameLang: opt.value })}
                        >
                          <span className="stg-visual-title">{opt.title}</span>
                          <span className="stg-visual-sub">{opt.sub}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {currentSection?.id === "charts" && (
              <div className="stg-chart-picker">
                <div className="stg-chart-options" role="radiogroup" aria-label="Gráficos na aba Geral">
                  {CHART_OPTIONS.map((option) => {
                    const id = chartModeGroupId + "-" + option.value;
                    return (
                      <label className="stg-chart-option" key={option.value}>
                        <input type="radio" name={chartModeGroupId} value={option.value}
                          checked={option.value === (settings.homeChartsMode ?? "auto")}
                          aria-labelledby={id + "-title"} aria-describedby={id + "-desc"}
                          onChange={() => void window.luminarch.updateSettings({ homeChartsMode: option.value })} />
                        <span className="stg-chart-face">
                          <span className="stg-chart-icon"><ChartModeIcon mode={option.value} /></span>
                          <svg className="stg-chart-check" width="16" height="16" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>
                          <span className="stg-chart-title" id={id + "-title"}>{option.title}</span>
                          <span className="stg-chart-description" id={id + "-desc"}>{option.sub}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {currentSection?.id === "overlays" && (
              <div className="stg-ov-layout">
                {/* Visualizador fixo (Live Preview estilo TUFFUI) */}
                <div className="stg-ov-preview-sticky">
                  <div className="stg-ov-preview-head">
                    <div className="stg-ov-test-modes" role="group" aria-label="Modo de teste do HUD">
                      {([{ id: "map", label: "Mapa" }, { id: "campaign", label: "Campanha" }] as const).map(({ id, label }) => (
                        <button
                          key={id}
                          type="button"
                          className={`btn ${!showRegexTest && hudTestMode === id ? "primary" : ""}`}
                          aria-pressed={!showRegexTest && hudTestMode === id}
                          onClick={() => {
                            previewDragCleanup.current?.();
                            previewAnimation.current?.cancel();
                            setHudTestMode(id);
                            setShowRegexTest(false);
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: "4px 10px", fontSize: 11 }}
                      aria-expanded={showRegexTest}
                      onClick={() => {
                        previewDragCleanup.current?.();
                        previewAnimation.current?.cancel();
                        setShowRegexTest((value) => !value);
                      }}
                    >
                      <span>{showRegexTest ? "Fechar teste" : "Testar Quick-Regex"}</span>
                      {getShortcutBindings(settings).quickRegex && <KeyCombo keys={shortcutLabel(getShortcutBindings(settings).quickRegex!)} size="xs" />}
                    </button>
                  </div>

                  {showRegexTest ? (
                    <div className="stg-ov-regex-test">
                      <RegexOverlay snapshot={snapshot} onClose={() => setShowRegexTest(false)} />
                    </div>
                  ) : (
                  <div className="stg-ov-stage" ref={previewStageRef}>
                    <img
                      src={`${settings.apiBaseUrl.replace(/\/+$/, "")}/images/gameplay.gif`}
                      alt=""
                      className="stg-ov-stage-bg"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                    <div className="stg-ov-stage-scrim" aria-hidden="true" />
                    {/* 6 pontos clicáveis no viewport simulado */}
                    {HUD_ANCHORS.map((anchor) => {
                      const active = shownAnchor === anchor;
                      return (
                        <button
                          key={anchor}
                          type="button"
                          className={`stg-ov-dot-anchor anchor-${anchor} ${active ? "active" : ""}`}
                          data-hud-anchor={anchor}
                          title={HUD_ANCHOR_LABELS[anchor]}
                          aria-label={`Posicionar HUD: ${HUD_ANCHOR_LABELS[anchor]}`}
                          aria-pressed={active}
                          onClick={() =>
                            void window.luminarch.updateSettings({
                              overlayHudAnchor: anchor,
                              overlayHudPos: null
                            })
                          }
                        />
                      );
                    })}

                    {/* Mini HUD refletindo posição, escala, opacidade e estado em tempo real */}
                    <div
                      ref={previewHudRef}
                      className={`stg-ov-hud-mock anchor-${shownAnchor === "custom" ? "top-center" : shownAnchor} ${!settings.overlayEnabled || !settings.overlayMapTimer ? "is-off" : ""}`}
                      style={{
                        transform: `scale(${settings.overlayScale ?? 1})`
                      }}
                    >
                      <HudOverlay
                        snapshot={hudPreview}
                        onPreviewDrag={startPreviewDrag}
                        previewOpacity={!settings.overlayEnabled || !settings.overlayMapTimer
                          ? 0.25
                          : Math.max(0.35, settings.overlayOpacity ?? 0.92)}
                      />
                    </div>

                    <div className="stg-ov-stage-hint">
                      Arraste a alça do HUD ou clique em um dos seis pontos
                    </div>
                  </div>
                  )}
                </div>

                {/* Controles abaixo do visualizador fixo */}
                <div className="stg-stack">
                  <div className="stg-group-card">
                    <ToggleSwitch
                      checked={settings.overlayEnabled}
                      label="Ativar overlays sobre o jogo"
                      description="Exibe janelas transparentes sobre o PoE2 no modo janela sem bordas."
                      onChange={(v) => void window.luminarch.updateSettings({ overlayEnabled: v })}
                    />
                    <div className="stg-divider" />
                    <ToggleSwitch
                      checked={settings.overlayMapTimer}
                      label="HUD de Tempo de Mapa & Sessão"
                      description="Barra compacta click-through com área atual, cronômetro do mapa, média, mapas concluídos e mortes via Client.txt."
                      onChange={(v) => void window.luminarch.updateSettings({ overlayMapTimer: v })}
                    />
                    <div className="stg-divider" />
                    <ToggleSwitch
                      checked={settings.overlayItemTip}
                      label={
                        <span className="row" style={{ gap: 6 }}>
                          <span>Popup de Waystone, Comparador PoB2 & Registrar Slot</span>
                          <KeyCombo keys="Ctrl+Alt+C" size="xs" />
                        </span>
                      }
                      description="Ao copiar um item ou Waystone no jogo, exibe alertas letais, comparação de upgrades com seu PoB2 e botão para registrar no slot automático."
                      onChange={(v) => void window.luminarch.updateSettings({ overlayItemTip: v })}
                    />
                  </div>

                  <div className="stg-group-card">
                    <div className="stg-row" style={{ marginBottom: 8 }}>
                      <div className="stg-row-info">
                        <div className="stg-row-title">Posição do HUD na tela</div>
                        <div className="stg-row-desc">
                          Arraste pela alça (⋮⋮) acima. No jogo, o HUD encaixa ao soltar perto de um dos seis pontos.
                        </div>
                      </div>
                      {settings.overlayHudAnchor === "custom" && (
                        <span className="badge warn">Personalizada</span>
                      )}
                    </div>
                    <div className="stg-anchor-grid" role="group" aria-label="Posição do HUD">
                      {HUD_ANCHORS.map((anchor) => {
                        const selected = shownAnchor === anchor;
                        return (
                          <button
                            key={anchor}
                            type="button"
                            className={`stg-anchor-btn ${selected ? "active" : ""}`}
                            aria-pressed={selected}
                            onClick={() =>
                              void window.luminarch.updateSettings({
                                overlayHudAnchor: anchor,
                                overlayHudPos: null
                              })
                            }
                          >
                            <HudPositionIcon anchor={anchor} />
                            <span>{HUD_ANCHOR_LABELS[anchor]}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="stg-divider" />
                    <ToggleSwitch
                      checked={settings.overlayLocked}
                      label={
                        <span className="row" style={{ gap: 6 }}>
                          <span>Clique atravessa o corpo do HUD</span>
                          <KeyCombo keys="Alt+Shift+L" size="xs" />
                        </span>
                      }
                      description="Cliques passam direto para o jogo; passar o mouse na barra superior (⋮⋮) libera o arraste automaticamente."
                      onChange={(v) => void window.luminarch.updateSettings({ overlayLocked: v })}
                    />
                    <div className="stg-divider" />
                    <div className="stg-row">
                      <div className="stg-row-info">
                        <div className="stg-row-title">Tamanho / Escala do HUD</div>
                        <div className="stg-row-desc">Ajusta o tamanho da fonte e da janela do HUD.</div>
                      </div>
                      <div className="row" style={{ gap: 4 }}>
                        {[
                          { v: 0.85, lbl: "85%" },
                          { v: 1, lbl: "100%" },
                          { v: 1.15, lbl: "115%" }
                        ].map((opt) => (
                          <button
                            key={opt.v}
                            type="button"
                            className={`btn ${(settings.overlayScale ?? 1) === opt.v ? "primary" : ""}`}
                            style={{ padding: "4px 9px", fontSize: 11.5 }}
                            onClick={() => void window.luminarch.updateSettings({ overlayScale: opt.v })}
                          >
                            {opt.lbl}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="stg-divider" />
                    <div className="stg-row">
                      <div className="stg-row-info">
                        <div className="stg-row-title">
                          Opacidade dos Overlays ({Math.round((settings.overlayOpacity ?? 0.92) * 100)}%)
                        </div>
                        <div className="stg-row-desc">Ajuste a transparência do HUD e popups sobre o jogo.</div>
                      </div>
                      <TuffRange
                        aria-label="Opacidade dos overlays"
                        aria-valuetext={Math.round((settings.overlayOpacity ?? 0.92) * 100) + "%"}
                        min={50}
                        max={100}
                        value={Math.round((settings.overlayOpacity ?? 0.92) * 100)}
                        onChange={(e) =>
                          void window.luminarch.updateSettings({ overlayOpacity: Number(e.target.value) / 100 })
                        }
                      />
                    </div>
                  </div>
                  <aside className="stg-row-desc">
                    <strong>Nota sobre a GGG:</strong> os overlays não leem a memória do jogo, não usam OCR e não enviam comandos ao PoE2. O Companion não é afiliado à Grinding Gear Games.
                  </aside>
                </div>
              </div>
            )}

            {currentSection?.id === "sync" && (
              <div className="stg-stack">
                <div className="stg-group-card">
                  <ToggleSwitch
                    checked={settings.sendAreaHistory}
                    label="Enviar histórico de áreas"
                    description="Salva a linha do tempo de mapas/zonas visitadas. Se desligado, envia apenas a área atual."
                    onChange={(v) => void window.luminarch.updateSettings({ sendAreaHistory: v })}
                  />
                  <div className="stg-divider" />
                  <ToggleSwitch
                    checked={settings.sendDeaths}
                    label="Enviar eventos de morte"
                    description="Registra mortes lidas no Client.txt para a IA identificar zonas e mods difíceis."
                    onChange={(v) => void window.luminarch.updateSettings({ sendDeaths: v })}
                  />
                </div>

                <div className="stg-group-card">
                  <div className="stg-row">
                    <div className="stg-row-info">
                      <div className="stg-row-title">Status da sincronização</div>
                      <div className="stg-row-desc">
                        Fila offline: <span className="mono">{syncStatus.pendingOps} pendente(s)</span> · Último sync:{" "}
                        <span className="mono">
                          {syncStatus.lastSyncAt
                            ? new Date(syncStatus.lastSyncAt).toLocaleTimeString("pt-BR", {
                                hour: "2-digit",
                                minute: "2-digit",
                                second: "2-digit"
                              })
                            : "—"}
                        </span>{" "}
                        · Catálogo <span className="mono">{syncStatus.catalogVersion ?? "local"}</span>
                      </div>
                    </div>
                    <RefreshActionButton
                      type="button"
                      className="btn build-btn-icon"
                      aria-busy={syncStatus.syncing}
                      disabled={syncStatus.syncing || !linkStatus.linked}
                      onClick={() => void window.luminarch.syncNow()}
                    >
                      {syncStatus.syncing ? "Sincronizando..." : "Sincronizar agora"}
                    </RefreshActionButton>
                  </div>
                  {syncStatus.lastError && (
                    <SurfaceNotice tone="error" className="surface-notice-spaced">
                      Último erro: {syncStatus.lastError}
                    </SurfaceNotice>
                  )}
                </div>
              </div>
            )}

            {currentSection?.id === "shortcuts" && <ShortcutSettings settings={settings} />}

            {currentSection?.id === "window" && (
              <div className="stg-stack">
                <div className="stg-group-card">
                  <ToggleSwitch
                    checked={settings.minimizeToTray}
                    label="Minimizar para a bandeja (System Tray)"
                    description="Ao clicar no X, o Companion continua monitorando o Client.txt na bandeja do sistema em vez de encerrar."
                    onChange={(v) => void window.luminarch.updateSettings({ minimizeToTray: v })}
                  />
                  <div className="stg-divider" />
                  <ToggleSwitch
                    checked={settings.soundEnabled !== false}
                    label="Sons da interface"
                    description="Toca micro-cliques táteis sutis ao clicar em botões, trocar abas, colar itens ou simular craft. Desligue para mutar."
                    onChange={(v) => {
                      if (v) playUiSound("toggleOn", true);
                      void window.luminarch.updateSettings({ soundEnabled: v });
                    }}
                  />
                </div>
              </div>
            )}

            {currentSection?.id === "account" && (
              <div className="stg-stack">
                <div className="stg-group-card">
                  <div className="stg-row">
                    <div className="stg-row-info">
                      <div className="stg-row-title">Status do dispositivo</div>
                      <div className="stg-row-desc">
                        {linkStatus.linked
                          ? linkStatus.email
                            ? `Conectado como ${linkStatus.email}`
                            : `Dispositivo vinculado (${linkStatus.deviceId?.slice(0, 8)}...)`
                          : "Este PC ainda não está conectado a uma conta Luminarch."}
                      </div>
                    </div>
                    <span className={`badge ${linkStatus.linked ? "ok" : linkStatus.revoked ? "err" : "warn"}`}>
                      {linkStatus.linked ? "Vinculado" : linkStatus.revoked ? "Revogado" : "Desconectado"}
                    </span>
                  </div>
                  <div className="row" style={{ marginTop: 10 }}>
                    <button type="button" className="btn" onClick={() => void window.luminarch.openDashboard()}>
                      Abrir Dashboard web
                    </button>
                    {linkStatus.linked && (
                      <button
                        type="button"
                        className="btn danger"
                        onClick={() => void window.luminarch.unlinkDevice()}
                      >
                        Desvincular este PC
                      </button>
                    )}
                  </div>
                </div>

                <div className="stg-group-card">
                  <div className="stg-row">
                    <div className="stg-row-info">
                      <div className="stg-row-title">OAuth Path of Exile (GGG)</div>
                      <div className="stg-row-desc">
                        {snapshot.gggStatus.authenticated
                          ? `Autenticado como ${snapshot.gggStatus.accountName ?? "conta GGG"}.`
                          : "Opcional. Permite importar personagens diretamente da API oficial da GGG quando disponível."}
                      </div>
                    </div>
                    <span className={`badge ${snapshot.gggStatus.authenticated ? "ok" : ""}`}>
                      {snapshot.gggStatus.authenticated ? snapshot.gggStatus.accountName ?? "Autenticado" : "Opcional"}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {currentSection?.id === "about" && (
              <div className="stg-stack">
                <div className="stg-group-card">
                  <div className="stg-row" style={{ marginBottom: 8 }}>
                    <div className="stg-row-info">
                      <div className="stg-row-title">Luminarch Companion v{snapshot.appVersion}</div>
                      <div className="stg-row-desc">
                        Assistente desktop para Path of Exile 2 com leitura local de Client.txt, overlays GGG-Safe,
                        Comparador PoB2, Simulador de Craft, Regex e integração direta via MCP com ChatGPT, Claude,
                        Gemini e Grok.
                      </div>
                    </div>
                    <span className="badge ok">GGG-Safe</span>
                  </div>
                  <div className="stg-row-desc" style={{ opacity: 0.78 }}>
                    Não afiliado à Grinding Gear Games.
                  </div>
                </div>

                <div className="stg-group-card">
                  <div className="stg-row">
                    <div className="stg-row-info">
                      <div className="stg-row-title">Atualizações</div>
                      <div className="stg-row-desc">
                        {updateStatus.checking
                          ? "Buscando atualizações..."
                          : updateStatus.installing
                            ? `Instalando v${updateStatus.latestVersion}...`
                            : updateStatus.downloading
                              ? `Baixando v${updateStatus.latestVersion} (${updateStatus.downloadProgress}%${
                                  updateStatus.totalBytes > 0
                                    ? ` · ${(updateStatus.downloadedBytes / (1024 * 1024)).toFixed(1)} / ${(updateStatus.totalBytes / (1024 * 1024)).toFixed(1)} MB`
                                    : ""
                                })`
                              : updateStatus.readyToInstall && updateStatus.latestVersion
                                ? `v${updateStatus.latestVersion} pronta para instalar e reiniciar.`
                                : updateStatus.available && updateStatus.latestVersion
                                  ? updateStatus.error
                                    ? `v${updateStatus.latestVersion} disponível. Erro: ${updateStatus.error}`
                                    : updateStatus.downloadUrl
                                      ? `Nova versão v${updateStatus.latestVersion} disponível para baixar.`
                                      : `Nova versão v${updateStatus.latestVersion} publicada, sem instalador para este sistema.`
                                  : updateStatus.error
                                    ? `Não foi possível verificar: ${updateStatus.error}`
                                    : updateStatus.checkedAt
                                      ? "Você está na versão mais recente."
                                      : "Nenhuma busca concluída ainda."}
                      </div>
                    </div>
                    <span className={`badge ${updateStatus.error ? "err" : updateStatus.checking || !updateStatus.checkedAt ? "" : updateStatus.available ? "warn" : "ok"}`} role="status">
                      {updateStatus.checking
                        ? "Verificando"
                        : updateStatus.error
                          ? "Falha"
                          : updateStatus.readyToInstall
                            ? "Pronta"
                            : updateStatus.available
                              ? `v${updateStatus.latestVersion}`
                              : updateStatus.checkedAt ? "Atualizado" : "Não verificado"}
                    </span>
                  </div>
                  {updateStatus.downloading && (
                    <div className="update-progress-track" style={{ marginTop: 10 }}>
                      <div
                        className="update-progress-fill"
                        style={{ width: `${Math.max(4, updateStatus.downloadProgress)}%` }}
                      />
                    </div>
                  )}
                  <div className="row" style={{ marginTop: 10 }}>
                    <button
                      type="button"
                      className="btn"
                      disabled={updateStatus.checking || updateStatus.downloading || updateStatus.installing}
                      onClick={() => void window.luminarch.checkForUpdates()}
                    >
                      {updateStatus.checking ? "Verificando..." : "Verificar atualizações"}
                    </button>
                    {updateStatus.downloading && (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => void window.luminarch.cancelUpdateDownload()}
                      >
                        Cancelar download
                      </button>
                    )}
                    {!updateStatus.downloading && updateStatus.readyToInstall && (
                      <button
                        type="button"
                        className="btn primary"
                        disabled={updateStatus.installing}
                        onClick={() => void window.luminarch.installUpdate()}
                      >
                        {updateStatus.installing ? "Instalando..." : "Reiniciar e atualizar"}
                      </button>
                    )}
                    {!updateStatus.downloading && !updateStatus.readyToInstall && updateStatus.available && updateStatus.downloadUrl && (
                      <button
                        type="button"
                        className="btn primary"
                        onClick={() => void window.luminarch.downloadUpdate()}
                      >
                        Atualizar para v{updateStatus.latestVersion}
                      </button>
                    )}
                    {updateStatus.releaseUrl && (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => void window.luminarch.openUpdateDownload()}
                      >
                        Notas da versão
                      </button>
                    )}
                  </div>
                </div>

                <div className="stg-group-card">
                  <div className="stg-row-title" style={{ marginBottom: 4 }}>
                    Conectar sua IA via MCP
                  </div>
                  <div className="stg-row-desc" style={{ marginBottom: 10 }}>
                    Copie o prompt pronto abaixo e cole no ChatGPT, Claude, Gemini ou Grok para configurar o servidor
                    MCP do Luminarch passo a passo.
                  </div>
                  <div className="stg-code-box mono" style={{ marginBottom: 10 }}>
                    {`${settings.apiBaseUrl.replace(/\/+$/, "")}/api/mcp`}
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    <button
                      type="button"
                      className="btn primary"
                      onClick={async () => {
                        const base = settings.apiBaseUrl.replace(/\/+$/, "");
                        const prompt = `Quero conectar o LuminarchAI (meu assistente de Path of Exile 2) a você via MCP. Me guie passo a passo:\n\n1. Instalar o servidor MCP (Streamable HTTP + OAuth 2.1): ${base}/api/mcp\n2. Criar ou entrar na minha conta gratuita: ${base}/login\n3. Baixar o Luminarch Companion (Windows/macOS): https://github.com/cesaroeduardo/poe2ai/releases/latest\n\nAssim que o MCP estiver conectado, leia meu personagem ativo, equipamentos e área atual e me diga qual o melhor próximo upgrade.`;
                        await window.luminarch.copyText(prompt);
                        playUiSound("success");
                        setCopiedAbout("prompt");
                        setTimeout(() => setCopiedAbout(null), 2200);
                      }}
                    >
                      {copiedAbout === "prompt" ? "Prompt copiado!" : "Copiar prompt MCP"}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={async () => {
                        const base = settings.apiBaseUrl.replace(/\/+$/, "");
                        await window.luminarch.copyText(`${base}/api/mcp`);
                        playUiSound("success");
                        setCopiedAbout("mcp");
                        setTimeout(() => setCopiedAbout(null), 2200);
                      }}
                    >
                      {copiedAbout === "mcp" ? "URL copiada!" : "Copiar URL do MCP"}
                    </button>
                  </div>
                </div>

                <div className="stg-group-card">
                  <div className="stg-row-title" style={{ marginBottom: 4 }}>
                    Projeto, Comunidade & Apoio
                  </div>
                  <div className="stg-row-desc" style={{ marginBottom: 10 }}>
                    Feito por <strong>@reidophotoshops</strong>. Se o Luminarch ajuda nas suas runs de PoE2, considere apoiar o projeto!
                  </div>
                  <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => void window.luminarch.openExternalUrl(settings.apiBaseUrl.replace(/\/+$/, ""))}
                    >
                      Site oficial
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => void window.luminarch.openExternalUrl("https://github.com/cesaroeduardo/poe2ai")}
                    >
                      GitHub
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => void window.luminarch.openExternalUrl("https://x.com/reidophotoshops/")}
                    >
                      Twitter / X
                    </button>
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => void window.luminarch.openExternalUrl("https://buymeacoffee.com/reidophotoshops")}
                    >
                      ☕ Buy Me a Coffee
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
