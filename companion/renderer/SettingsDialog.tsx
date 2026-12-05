import React, { useEffect, useMemo, useRef, useState } from "react";
import type { CompanionSettings, CompanionSnapshot } from "../shared/types";
import { playUiSound } from "./ui-sounds";
import { KeyCombo } from "./KeyHint";

type SettingsDialogProps = {
  open: boolean;
  snapshot: CompanionSnapshot;
  onClose: () => void;
};

type SectionId = "game" | "overlays" | "sync" | "window" | "account" | "updates" | "about";

type SectionDef = {
  id: SectionId;
  group: string;
  label: string;
  subtitle: string;
  keywords: string;
};

const SECTIONS: SectionDef[] = [
  {
    id: "overlays",
    group: "Jogo",
    label: "Overlays (GGG-Safe)",
    subtitle: "HUD de Tempo de Mapa, Quick-Regex (Alt+R) e alertas de Waystone/Item sem automação.",
    keywords: "overlay hud mapa timer regex alt r popup waystone price check opacidade travar arrastar click through"
  },
  {
    id: "game",
    group: "Jogo",
    label: "Client.txt & Idioma",
    subtitle: "Caminho do log do Path of Exile 2 e idioma dos itens copiados.",
    keywords: "client txt log pasta arquivo caminho detectar idioma portugues ingles auto jogo poe2"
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
    label: "Janela, Bandeja & Som",
    subtitle: "Comportamento ao fechar a janela, System Tray e sons da interface.",
    keywords: "janela bandeja system tray minimizar fechar segundo plano background som audio mute silenciar clique efeitos sonoros"
  },
  {
    id: "account",
    group: "Conexão",
    label: "Conta",
    subtitle: "Status do dispositivo conectado e acesso ao dashboard web.",
    keywords: "conta email dashboard desvincular sair conectado"
  },
  {
    id: "updates",
    group: "Aplicativo",
    label: "Atualizações",
    subtitle: "Versão instalada e atualizações automáticas dentro do app.",
    keywords: "atualizacao update versao github release baixar"
  },
  {
    id: "about",
    group: "Sobre",
    label: "Sobre o Luminarch",
    subtitle: "Sobre o projeto, conexão MCP, GitHub, site oficial e apoio.",
    keywords: "sobre about projeto github site mcp prompt copiar twitter x reidophotoshops buy me a coffee cafe apoio"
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
    case "sync":
      return (
        <svg {...props}>
          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
          <path d="M16 16h5v5" />
        </svg>
      );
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
    case "updates":
      return (
        <svg {...props}>
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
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
  return (
    <div className="stg-row">
      <div className="stg-row-info">
        <div className="stg-row-title">{label}</div>
        <div className="stg-row-desc">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`stg-switch ${checked ? "on" : ""}`}
        onClick={() => {
          playUiSound(!checked ? "toggleOn" : "toggleOff");
          onChange(!checked);
        }}
      >
        <span className="stg-switch-knob" />
      </button>
    </div>
  );
}

const LANG_OPTIONS: Array<{ value: CompanionSettings["gameLang"]; title: string; sub: string }> = [
  { value: "auto", title: "Automático", sub: "Detecta PT ou EN" },
  { value: "pt", title: "Português", sub: "Cliente PT-BR" },
  { value: "en", title: "Inglês", sub: "Cliente EN" }
];

export function SettingsDialog({ open, snapshot, onClose }: SettingsDialogProps) {
  const [activeSection, setActiveSection] = useState<SectionId>("overlays");
  const [query, setQuery] = useState("");
  const [copiedAbout, setCopiedAbout] = useState<"prompt" | "mcp" | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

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

          <div className="stg-search-wrap">
            <svg
              className="stg-search-icon"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              ref={searchRef}
              className="stg-search"
              placeholder="Buscar ajuste..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="stg-search-clear"
                aria-label="Limpar busca"
                onClick={() => {
                  setQuery("");
                  searchRef.current?.focus();
                }}
              >
                ×
              </button>
            )}
          </div>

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
            {filteredSections.length === 0 && (
              <div className="stg-nav-empty">
                Nenhum ajuste para "{query}".
              </div>
            )}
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
              <div className="stg-empty-state">
                <p className="muted">Nenhuma configuração encontrada para "{query}".</p>
                <button type="button" className="btn" onClick={() => setQuery("")}>
                  Limpar busca
                </button>
              </div>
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

            {currentSection?.id === "overlays" && (
              <div className="stg-ov-layout">
                {/* Visualizador fixo (Live Preview estilo TUFFUI) */}
                <div className="stg-ov-preview-sticky">
                  <div className="stg-ov-preview-head">
                    <div className="row" style={{ gap: 6 }}>
                      <span className={`badge ${settings.overlayEnabled && settings.overlayMapTimer ? "ok" : "warn"}`}>
                        {!settings.overlayEnabled
                          ? "Overlays desativados"
                          : settings.overlayMapTimer
                            ? "Preview ao vivo"
                            : "HUD oculto"}
                      </span>
                      <span className="muted mono" style={{ fontSize: 11 }}>
                        {Math.round((settings.overlayScale ?? 1) * 100)}% · {Math.round((settings.overlayOpacity ?? 0.92) * 100)}%
                        {settings.overlayLocked ? " · Click-through" : " · Interativo"}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: "4px 10px", fontSize: 11 }}
                      disabled={!settings.overlayEnabled}
                      onClick={() => void window.luminarch.toggleRegexOverlay()}
                    >
                      <span>Testar Quick-Regex</span>
                      <KeyCombo keys="Alt+R" size="xs" />
                    </button>
                  </div>

                  <div className="stg-ov-stage">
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
                    {(
                      [
                        "top-left",
                        "top-center",
                        "top-right",
                        "bottom-left",
                        "bottom-center",
                        "bottom-right"
                      ] as const
                    ).map((anchor) => {
                      const active = (settings.overlayHudAnchor ?? "top-center") === anchor;
                      return (
                        <button
                          key={anchor}
                          type="button"
                          className={`stg-ov-dot-anchor anchor-${anchor} ${active ? "active" : ""}`}
                          title={`Posicionar HUD em ${anchor}`}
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
                      className={`stg-ov-hud-mock anchor-${
                        settings.overlayHudAnchor && settings.overlayHudAnchor !== "custom"
                          ? settings.overlayHudAnchor
                          : "top-center"
                      } ${!settings.overlayEnabled || !settings.overlayMapTimer ? "is-off" : ""}`}
                      style={{
                        opacity:
                          !settings.overlayEnabled || !settings.overlayMapTimer
                            ? 0.25
                            : Math.max(0.35, settings.overlayOpacity ?? 0.92),
                        transform: `scale(${settings.overlayScale ?? 1})`
                      }}
                    >
                      <div className="stg-ov-hud-drag">⋮⋮</div>
                      <div className="stg-ov-hud-row">
                        <span className="stg-ov-hud-pulse" />
                        <span className="stg-ov-hud-area">
                          {snapshot.lastArea?.namePt ?? "Clearfell Encampment"}
                        </span>
                        <span className="stg-ov-hud-sep">·</span>
                        <span className="mono stg-ov-hud-time">02:14</span>
                        <span className="stg-ov-hud-sep">·</span>
                        <span className="mono muted">3 mapas</span>
                      </div>
                    </div>

                    <div className="stg-ov-stage-hint">
                      Clique em qualquer ponto da tela para reposicionar o HUD
                    </div>
                  </div>
                </div>

                {/* Controles abaixo do visualizador fixo */}
                <div className="stg-stack">
                  <div className="stg-group-card">
                    <ToggleSwitch
                      checked={settings.overlayEnabled}
                      label="Ativar Overlays sobre o jogo (100% GGG-Safe)"
                      description="Exibe janelas transparentes sobre o PoE2 em Windowed Fullscreen. Zero leitura de memória, zero OCR e zero envio de teclas."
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
                      checked={settings.overlayRegexShortcut}
                      label={
                        <span className="row" style={{ gap: 6 }}>
                          <span>Quick-Picker de Regex</span>
                          <KeyCombo keys="Alt+R" size="xs" />
                        </span>
                      }
                      description="Abre um popup rápido com suas Regex Favoritas e busca. Clicar copia para o clipboard e fecha — você só aperta Ctrl+V no jogo."
                      onChange={(v) => void window.luminarch.updateSettings({ overlayRegexShortcut: v })}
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
                    <div className="stg-divider" />
                    <ToggleSwitch
                      checked={Boolean(settings.overlayCapsLockShortcut)}
                      label={
                        <span className="row" style={{ gap: 6 }}>
                          <span>Abrir/fechar Comparador PoB2</span>
                          <KeyCombo keys="CapsLock" size="xs" />
                        </span>
                      }
                      description="Permite abrir ou fechar rapidamente o overlay de Comparador de Item e Registro de Slot pressionando CapsLock."
                      onChange={(v) => void window.luminarch.updateSettings({ overlayCapsLockShortcut: v })}
                    />
                  </div>

                  <div className="stg-group-card">
                    <div className="stg-row" style={{ marginBottom: 8 }}>
                      <div className="stg-row-info">
                        <div className="stg-row-title">Posição do HUD na tela</div>
                        <div className="stg-row-desc">
                          Escolha um canto fixo ou arraste diretamente pela barra superior (⋮⋮) do overlay sobre o jogo.
                        </div>
                      </div>
                      {settings.overlayHudAnchor === "custom" && (
                        <span className="badge warn">Personalizada</span>
                      )}
                    </div>
                    <div className="stg-anchor-grid">
                      {(
                        [
                          { id: "top-left", label: "↖ Topo Esq." },
                          { id: "top-center", label: "↑ Topo Centro" },
                          { id: "top-right", label: "↗ Topo Dir." },
                          { id: "bottom-left", label: "↙ Base Esq." },
                          { id: "bottom-center", label: "↓ Base Centro" },
                          { id: "bottom-right", label: "↘ Base Dir." }
                        ] as const
                      ).map((pos) => (
                        <button
                          key={pos.id}
                          type="button"
                          className={`stg-anchor-btn ${(settings.overlayHudAnchor ?? "top-center") === pos.id ? "active" : ""}`}
                          onClick={() =>
                            void window.luminarch.updateSettings({
                              overlayHudAnchor: pos.id,
                              overlayHudPos: null
                            })
                          }
                        >
                          {pos.label}
                        </button>
                      ))}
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
                      <input
                        type="range"
                        min={50}
                        max={100}
                        value={Math.round((settings.overlayOpacity ?? 0.92) * 100)}
                        onChange={(e) =>
                          void window.luminarch.updateSettings({ overlayOpacity: Number(e.target.value) / 100 })
                        }
                        style={{ width: 140, accentColor: "#ffffff" }}
                      />
                    </div>
                  </div>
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
                    <button
                      type="button"
                      className="btn"
                      disabled={syncStatus.syncing || !linkStatus.linked}
                      onClick={() => void window.luminarch.syncNow()}
                    >
                      {syncStatus.syncing ? "Sincronizando..." : "Sincronizar agora"}
                    </button>
                  </div>
                  {syncStatus.lastError && (
                    <div className="alert err" style={{ marginTop: 10 }}>
                      Último erro: {syncStatus.lastError}
                    </div>
                  )}
                </div>
              </div>
            )}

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

            {currentSection?.id === "updates" && (
              <div className="stg-stack">
                <div className="stg-group-card">
                  <div className="stg-row">
                    <div className="stg-row-info">
                      <div className="stg-row-title">Luminarch Companion v{snapshot.appVersion}</div>
                      <div className="stg-row-desc">
                        {updateStatus.checking
                          ? "Verificando novas releases..."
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
                                  ? `Nova versão v${updateStatus.latestVersion} disponível para instalação automática.`
                                  : updateStatus.error
                                    ? `Erro: ${updateStatus.error}`
                                    : "Você está na versão mais recente."}
                      </div>
                    </div>
                    <span className={`badge ${updateStatus.readyToInstall ? "ok" : updateStatus.available ? "warn" : "ok"}`}>
                      {updateStatus.readyToInstall
                        ? "Pronta"
                        : updateStatus.available
                          ? `v${updateStatus.latestVersion}`
                          : "Atualizado"}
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
                    {!updateStatus.downloading && !updateStatus.readyToInstall && updateStatus.available && (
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
                    Não afiliado à Grinding Gear Games. Inclui módulos e dados de campanha inspirados no Guia do Exilado (MIT).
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
