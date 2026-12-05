import React, { useEffect, useMemo, useState } from "react";
import skillsSeed from "../vendor/guia/skills-seed.json";
import { findPoe2Class, POE2_CLASSES } from "../shared/poe2-classes";
import { type CompanionSlot, type CompanionSnapshot } from "../shared/types";
import { ClassCrest } from "./ClassCrest";
import appIconUrl from "../build/tray-icon.png";
import { CraftPanel } from "./CraftPanel";
import { InventoryPaperdoll } from "./InventoryPaperdoll";
import { PobComparatorPanel } from "./PobComparatorPanel";
import { SessionPanel } from "./SessionPanel";
import { SettingsDialog } from "./SettingsDialog";
import { TuffInset, TuffPanel, TuffShell, TuffShellHeader } from "./Surface";
import { EconomyAndPricePanel, RegexGeneratorPanel, WaystoneAlertCard } from "./ToolsPanel";
import { playUiSound, setSoundsEnabled } from "./ui-sounds";

type SkillEntry = { en: string; pt: string };
const ALL_SKILLS = (skillsSeed as { skills: SkillEntry[] }).skills ?? [];

function formatTime(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function App() {
  const [snapshot, setSnapshot] = useState<CompanionSnapshot | null>(null);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [linkCodeInput, setLinkCodeInput] = useState("");
  const [notice, setNotice] = useState<{ text: string; type: "info" | "err" } | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState<"main" | "session" | "economy" | "regex" | "craft" | "pob2">("main");
  const [showCharModal, setShowCharModal] = useState(false);
  const [showPobModal, setShowPobModal] = useState(false);
  const [pobInput, setPobInput] = useState("");
  const [pobBusy, setPobBusy] = useState(false);
  const [craftAutoLoad, setCraftAutoLoad] = useState(0);
  const [busy, setBusy] = useState(false);

  const [editingCharId, setEditingCharId] = useState<string | undefined>(undefined);
  const [charName, setCharName] = useState("");
  const [charClass, setCharClass] = useState("Monk");
  const [charAscendancy, setCharAscendancy] = useState("");
  const [charLevel, setCharLevel] = useState("1");
  const [charSkill, setCharSkill] = useState("");
  const [skillFocused, setSkillFocused] = useState(false);

  useEffect(() => {
    void window.luminarch.getSnapshot().then(setSnapshot);
    const unsub = window.luminarch.onSnapshot(setSnapshot);
    const unsubNav = window.luminarch.onNavigate((tab) => {
      if (tab === "craft-load") {
        setActiveTab("craft");
        setCraftAutoLoad((n) => n + 1);
        return;
      }
      if (tab === "pob2" || tab === "main" || tab === "session" || tab === "economy" || tab === "regex" || tab === "craft") {
        setActiveTab(tab);
      }
    });
    return () => {
      unsub();
      unsubNav();
    };
  }, []);

  useEffect(() => {
    if (snapshot) {
      setSoundsEnabled(snapshot.settings.soundEnabled !== false);
    }
  }, [snapshot?.settings.soundEnabled]);

  useEffect(() => {
    function handlePointerClick(e: MouseEvent) {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest("button");
      if (!btn || btn.hasAttribute("disabled")) return;
      if (btn.dataset.sound === "none") return;
      if (btn.getAttribute("role") === "switch") return;
      if (btn.classList.contains("tab-btn")) {
        playUiSound("tab");
        return;
      }
      playUiSound("click");
    }
    document.addEventListener("click", handlePointerClick, true);
    return () => document.removeEventListener("click", handlePointerClick, true);
  }, []);

  const selectedClassInfo = useMemo(() => findPoe2Class(charClass) ?? POE2_CLASSES[0], [charClass]);

  const skillSuggestions = useMemo(() => {
    const q = charSkill.trim().toLowerCase();
    const list = q
      ? ALL_SKILLS.filter(
          (s) => s.en.toLowerCase().includes(q) || s.pt.toLowerCase().includes(q)
        )
      : ALL_SKILLS;
    return list.slice(0, 8);
  }, [charSkill]);

  if (!snapshot) {
    return (
      <div className="app-shell">
        <p className="muted">Carregando Luminarch Companion...</p>
      </div>
    );
  }

  function openNewCharModal() {
    setEditingCharId(undefined);
    setCharName("");
    setCharClass("Monk");
    setCharAscendancy("");
    setCharLevel("1");
    setCharSkill("");
    setShowCharModal(true);
  }

  function openEditCharModal() {
    if (!snapshot?.activeCharacter) return openNewCharModal();
    const c = snapshot.activeCharacter;
    setEditingCharId(c.id);
    setCharName(c.name);
    setCharClass(c.class ?? "Monk");
    setCharAscendancy(c.ascendancy ?? "");
    setCharLevel(c.level ? String(c.level) : "1");
    setCharSkill(c.mainSkill ?? "");
    setShowCharModal(true);
  }

  async function handlePasswordAuth(e: React.FormEvent) {
    e.preventDefault();
    if (!authEmail.trim() || !authPassword) return;
    setBusy(true);
    setNotice(null);
    const res = await window.luminarch.authWithPassword({
      mode: authMode,
      email: authEmail.trim(),
      password: authPassword
    });
    setBusy(false);
    if (!res.ok) {
      setNotice({ text: res.error ?? "Não foi possível entrar na conta.", type: "err" });
      return;
    }
    setAuthPassword("");
    if (res.needsEmailConfirmation) {
      setAuthMode("signin");
      setNotice({
        text: res.message ?? "Conta criada! Confirme seu e-mail e depois faça login.",
        type: "info"
      });
      return;
    }
    setNotice({
      text: authMode === "signup" ? "Conta criada e PC conectado!" : "Login realizado e PC conectado!",
      type: "info"
    });
  }

  async function handleLinkCode(e: React.FormEvent) {
    e.preventDefault();
    if (!linkCodeInput.trim()) return;
    setBusy(true);
    setNotice(null);
    const res = await window.luminarch.linkWithCode(linkCodeInput.trim());
    setBusy(false);
    if (!res.ok) {
      setNotice({ text: res.error ?? "Não foi possível vincular.", type: "err" });
      return;
    }
    setLinkCodeInput("");
    setNotice({ text: "PC vinculado com sucesso ao Luminarch!", type: "info" });
  }

  async function handleGggOAuth() {
    setBusy(true);
    setNotice(null);
    const res = await window.luminarch.startGggOAuth();
    setBusy(false);
    if (!res.ok) {
      setNotice({ text: res.error ?? "Falha no login OAuth da GGG.", type: "err" });
      return;
    }
    setNotice({
      text: res.message ?? (res.linked ? "Conta GGG vinculada!" : "GGG autenticado; cole o código do dashboard."),
      type: "info"
    });
  }

  async function handleSaveCharacter(e: React.FormEvent) {
    e.preventDefault();
    if (!charName.trim()) return;
    const res = await window.luminarch.saveCharacter({
      ...(editingCharId ? { id: editingCharId } : {}),
      name: charName.trim(),
      class: charClass || null,
      ascendancy: charAscendancy || null,
      level: charLevel ? Number(charLevel) : null,
      mainSkill: charSkill.trim() || null,
      isActive: true
    });
    if (!res.ok) {
      setNotice({ text: res.error ?? "Erro ao salvar personagem.", type: "err" });
      return;
    }
    setShowCharModal(false);
  }

  async function handlePasteToSlot(slot: CompanionSlot, rawText?: string) {
    const res = await window.luminarch.pasteItemToSlot(slot, rawText);
    if (!res.ok) {
      playUiSound("error");
      setNotice({ text: res.error ?? "Não foi possível colar o item no slot.", type: "err" });
      return;
    }
    playUiSound("success");
    setNotice({ text: `Item salvo no slot ${slot} e enfileirado para o MCP.`, type: "info" });
  }

  async function handleRemoveFromSlot(slot: CompanionSlot) {
    const res = await window.luminarch.removeItemFromSlot(slot);
    if (!res.ok) {
      setNotice({ text: res.error ?? "Não foi possível remover o item do slot.", type: "err" });
      return;
    }
    setNotice({ text: `Item removido do slot ${slot}.`, type: "info" });
  }

  const {
    logStatus,
    linkStatus,
    gggStatus,
    syncStatus,
    activeCharacter,
    characters,
    equippedGear,
    lastArea,
    lastItem,
    lastWaystoneCheck,
    importedBuild,
    sessionStats,
    updateStatus,
    settings
  } = snapshot;

  return (
    <div className="app-frame">
      <div className="win-titlebar">
        <img className="win-titlebar-icon" src={appIconUrl} alt="" />
        <span className="win-titlebar-text">Luminarch Companion</span>
        <span className="win-titlebar-ver">v{snapshot.appVersion}</span>
      </div>
      <div className="app-shell">
      <header className="header">
        <nav className="tab-bar header-tabs">
          <button
            type="button"
            className={`tab-btn ${activeTab === "main" ? "active" : ""}`}
            onClick={() => setActiveTab("main")}
          >
            Geral
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "session" ? "active" : ""}`}
            onClick={() => setActiveTab("session")}
          >
            Sessão
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "economy" ? "active" : ""}`}
            onClick={() => setActiveTab("economy")}
          >
            Trade
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "regex" ? "active" : ""}`}
            onClick={() => setActiveTab("regex")}
          >
            Regex
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "craft" ? "active" : ""}`}
            onClick={() => setActiveTab("craft")}
          >
            Craft
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "pob2" ? "active" : ""}`}
            onClick={() => setActiveTab("pob2")}
          >
            PoB2
          </button>
        </nav>

        <div className="row" style={{ gap: 6 }}>
          <button
            type="button"
            className="icon-btn"
            title={syncStatus.syncing ? "Sincronizando..." : "Sincronizar agora"}
            aria-label="Sincronizar agora"
            onClick={() => void window.luminarch.syncNow()}
            disabled={syncStatus.syncing || !linkStatus.linked}
          >
            <svg
              className={syncStatus.syncing ? "icon-spin" : ""}
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
              <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
              <path d="M16 16h5v5" />
            </svg>
          </button>
          <button
            type="button"
            className="icon-btn"
            title="Configurações"
            aria-label="Configurações"
            onClick={() => setShowSettings(true)}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
        </div>
      </header>

      {notice && (
        <div className={`alert alert-dismissible ${notice.type}`}>
          <span>{notice.text}</span>
          <button
            type="button"
            className="alert-close"
            title="Fechar aviso"
            aria-label="Fechar aviso"
            onClick={() => setNotice(null)}
          >
            ×
          </button>
        </div>
      )}

      {updateStatus.available && updateStatus.latestVersion && (
        <div className="alert info update-banner" style={{ marginTop: 0 }}>
          <div className="row space-between" style={{ gap: 10 }}>
            <div style={{ minWidth: 0 }}>
              {updateStatus.installing ? (
                <span>
                  Instalando <strong>v{updateStatus.latestVersion}</strong>… o app será reiniciado em instantes.
                </span>
              ) : updateStatus.readyToInstall ? (
                <span>
                  <strong>v{updateStatus.latestVersion}</strong> baixada e pronta para instalar.
                </span>
              ) : updateStatus.downloading ? (
                <span>
                  Baixando <strong>v{updateStatus.latestVersion}</strong>…{" "}
                  <strong className="mono">{updateStatus.downloadProgress}%</strong>
                  {updateStatus.totalBytes > 0 && (
                    <span className="muted mono" style={{ marginLeft: 6, fontSize: 11 }}>
                      ({(updateStatus.downloadedBytes / (1024 * 1024)).toFixed(1)} /{" "}
                      {(updateStatus.totalBytes / (1024 * 1024)).toFixed(1)} MB)
                    </span>
                  )}
                </span>
              ) : (
                <span>
                  Nova versão disponível: <strong>v{updateStatus.latestVersion}</strong>
                </span>
              )}
              {updateStatus.error && (
                <div className="muted" style={{ fontSize: 11, color: "#fca5a5", marginTop: 2 }}>
                  {updateStatus.error}
                </div>
              )}
            </div>
            <div className="row" style={{ gap: 6, flexShrink: 0 }}>
              {updateStatus.downloading ? (
                <button
                  type="button"
                  className="btn"
                  onClick={() => void window.luminarch.cancelUpdateDownload()}
                >
                  Cancelar
                </button>
              ) : updateStatus.readyToInstall ? (
                <button
                  type="button"
                  className="btn primary"
                  disabled={updateStatus.installing}
                  onClick={() => void window.luminarch.installUpdate()}
                >
                  {updateStatus.installing ? "Instalando..." : "Reiniciar e atualizar"}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => void window.luminarch.downloadUpdate()}
                >
                  Atualizar agora
                </button>
              )}
            </div>
          </div>
          {updateStatus.downloading && (
            <div className="update-progress-track">
              <div
                className="update-progress-fill"
                style={{ width: `${Math.max(4, updateStatus.downloadProgress)}%` }}
              />
            </div>
          )}
        </div>
      )}

      {activeTab === "session" && <SessionPanel session={sessionStats} />}

      {activeTab === "economy" && (
        <EconomyAndPricePanel lastItem={lastItem} onNotify={(text, type) => setNotice({ text, type })} />
      )}

      {activeTab === "regex" && (
        <RegexGeneratorPanel defaultLang={settings.gameLang} onNotify={(text, type) => setNotice({ text, type })} />
      )}

      {activeTab === "craft" && <CraftPanel lastItem={lastItem} autoLoadSignal={craftAutoLoad} />}

      {activeTab === "pob2" && (
        <PobComparatorPanel
          lastItem={lastItem}
          equippedGear={equippedGear}
          importedBuild={importedBuild}
          onOpenImportModal={() => {
            setPobInput("");
            setShowPobModal(true);
          }}
        />
      )}

      {activeTab === "main" && (
        <div className="home-two-col">
          <div className="home-col">
            {lastWaystoneCheck?.isWaystone && <WaystoneAlertCard check={lastWaystoneCheck} />}

            {/* 1. ÚLTIMO MAPA / ÁREA */}
            <TuffShell>
              <TuffShellHeader
                icon={
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
                    <line x1="9" y1="3" x2="9" y2="18" />
                    <line x1="15" y1="6" x2="15" y2="21" />
                  </svg>
                }
                title="Último mapa / área"
                subtitle={lastArea ? `Entrou às ${formatTime(lastArea.observedAt)}` : "Monitoramento via Client.txt"}
                badge={lastArea?.act ? <span className="badge">Ato {lastArea.act}</span> : undefined}
              />
              <TuffPanel>
                {lastArea ? (
                  <div>
                    <div className="area-title">{lastArea.namePt}</div>
                    <div className="muted" style={{ marginTop: 4, fontSize: 12 }}>
                      {lastArea.nameEn !== lastArea.namePt ? `${lastArea.nameEn} · ` : ""}
                      ID <span className="mono">{lastArea.areaId}</span>
                      {lastArea.areaLevel ? ` · Nível ${lastArea.areaLevel}` : ""}
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>
                      Aguardando entrada em uma área no Client.txt. As missões e próximos passos aparecem no ChatGPT.
                    </p>
                    {logStatus.ok && !logStatus.hasObservedArea && (
                      <div className="alert info">
                        O log foi aberto, mas nenhuma área foi lida ainda. Entre em um mapa/zona no jogo.
                      </div>
                    )}
                  </div>
                )}
              </TuffPanel>
            </TuffShell>

            {/* 2. PERSONAGEM ATUAL */}
            <TuffShell>
              <TuffShellHeader
                icon={
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                }
                title="Personagem atual"
                subtitle={activeCharacter ? `${activeCharacter.class ?? "Classe?"}${activeCharacter.ascendancy ? ` · ${activeCharacter.ascendancy}` : ""}` : "Nenhum personagem ativo"}
                aside={
                  <>
                    {activeCharacter && (
                      <button className="btn" onClick={openEditCharModal}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                          <path d="m15 5 4 4" />
                        </svg>
                        <span>Editar</span>
                      </button>
                    )}
                    <button
                      className="btn"
                      onClick={() => {
                        setPobInput("");
                        setShowPobModal(true);
                      }}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      <span>Importar PoB2</span>
                    </button>
                    <button className="btn primary" onClick={openNewCharModal}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                      <span>Novo</span>
                    </button>
                  </>
                }
              />
              <TuffPanel className={activeCharacter ? "tuff-char-panel" : ""}>
                {activeCharacter ? (
                  <div className="tuff-char-hero">
                    <ClassCrest
                      className={activeCharacter.class}
                      ascendancy={activeCharacter.ascendancy}
                      variant="banner"
                    />
                    <div className="tuff-char-hero-body">
                      <div style={{ minWidth: 0 }}>
                        <strong className="tuff-char-name">{activeCharacter.name}</strong>
                        <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                          {activeCharacter.class ?? "Classe?"}
                          {activeCharacter.ascendancy ? ` (${activeCharacter.ascendancy})` : ""} · Nv{" "}
                          {activeCharacter.level ?? "?"}
                        </div>
                        {activeCharacter.mainSkill && (
                          <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                            Skill: {activeCharacter.mainSkill}
                          </div>
                        )}
                      </div>
                      {characters.length > 1 && (
                        <select
                          className="select"
                          value={activeCharacter.id}
                          onChange={(e) => void window.luminarch.selectActiveCharacter(e.target.value)}
                        >
                          {characters.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>
                    Nenhum personagem ativo cadastrado. Clique em <strong>Novo</strong> para escolher classe e skill.
                  </p>
                )}

                {importedBuild && (
                  <div className={activeCharacter ? "tuff-char-build-wrap" : ""}>
                    <TuffInset className="tuff-build-inset">
                      <div className="row space-between">
                        <div>
                          <div className="status-label">Build alvo (.build)</div>
                          <strong>{importedBuild.name}</strong>
                          <div className="muted" style={{ fontSize: 11.5 }}>
                            {importedBuild.className ?? "Classe?"}
                            {importedBuild.ascendancy ? ` (${importedBuild.ascendancy})` : ""}
                            {importedBuild.mainSkill ? ` · ${importedBuild.mainSkill}` : ""} ·{" "}
                            {Object.keys(importedBuild.targetSlots).length} slot(s) mapeados
                          </div>
                        </div>
                        <button type="button" className="btn" onClick={() => void window.luminarch.clearImportedBuild()}>
                          Remover
                        </button>
                      </div>
                    </TuffInset>
                  </div>
                )}
              </TuffPanel>
            </TuffShell>

            {!linkStatus.linked && (
              <TuffShell>
                <TuffShellHeader
                  icon={
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                      <polyline points="10 17 15 12 10 7" />
                      <line x1="15" y1="12" x2="3" y2="12" />
                    </svg>
                  }
                  title={authMode === "signin" ? "Entrar na conta Luminarch" : "Criar conta Luminarch"}
                  subtitle="Conecte este PC para sincronizar com o MCP"
                  aside={
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setAuthMode((m) => (m === "signin" ? "signup" : "signin"));
                        setNotice(null);
                      }}
                    >
                      {authMode === "signin" ? "Criar conta" : "Já tenho conta"}
                    </button>
                  }
                />
                <TuffPanel>
                  <form onSubmit={handlePasswordAuth} style={{ display: "grid", gap: 8 }}>
                    <input
                      className="input"
                      type="email"
                      autoComplete="email"
                      placeholder="Seu e-mail"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      required
                    />
                    <input
                      className="input"
                      type="password"
                      autoComplete={authMode === "signin" ? "current-password" : "new-password"}
                      placeholder={authMode === "signin" ? "Sua senha" : "Crie uma senha (mín. 6 caracteres)"}
                      minLength={6}
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      required
                    />
                    <button
                      className="btn primary"
                      type="submit"
                      disabled={busy || !authEmail.trim() || authPassword.length < 6}
                    >
                      {busy
                        ? "Conectando..."
                        : authMode === "signin"
                          ? "Entrar e conectar PC"
                          : "Criar conta e conectar PC"}
                    </button>
                  </form>

                  <details style={{ marginTop: 12 }}>
                    <summary className="muted" style={{ cursor: "pointer", userSelect: "none" }}>
                      Outras opções (código do dashboard / OAuth GGG)
                    </summary>
                    <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
                      <form className="row" onSubmit={handleLinkCode}>
                        <input
                          className="input mono"
                          style={{ flex: 1 }}
                          placeholder="Código de vínculo (ex: ABCD-1234)"
                          value={linkCodeInput}
                          onChange={(e) => setLinkCodeInput(e.target.value)}
                        />
                        <button className="btn" type="submit" disabled={busy || !linkCodeInput.trim()}>
                          Vincular
                        </button>
                      </form>
                      <div className="row">
                        <button className="btn" type="button" onClick={() => void handleGggOAuth()} disabled={busy}>
                          Entrar com OAuth GGG (PKCE)
                        </button>
                        <button className="btn" type="button" onClick={() => void window.luminarch.openDashboard()}>
                          Abrir Dashboard
                        </button>
                      </div>
                    </div>
                  </details>
                </TuffPanel>
              </TuffShell>
            )}
          </div>
          <div className="home-col">
            {/* 4. INVENTÁRIO */}
            <InventoryPaperdoll
              equippedGear={equippedGear}
              hasActiveCharacter={Boolean(activeCharacter)}
              gggAuthenticated={gggStatus.authenticated}
              lastItem={lastItem}
              onPasteToSlot={handlePasteToSlot}
              onRemoveFromSlot={handleRemoveFromSlot}
              onCreateCharacter={openNewCharModal}
            />
          </div>
        </div>
      )}

      {snapshot.conflicts.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Avisos de conflito</h2>
          </div>
          {snapshot.conflicts.map((c) => (
            <div key={c.id} className="alert info">
              {c.message}
            </div>
          ))}
        </section>
      )}

      {/* DIALOG DE CONFIGURAÇÕES (estilo TrueDiv v1.2) */}
      <SettingsDialog open={showSettings} snapshot={snapshot} onClose={() => setShowSettings(false)} />

      {showPobModal && (
        <div className="modal-backdrop" onClick={() => setShowPobModal(false)}>
          <div className="modal-shell-wrap" onClick={(e) => e.stopPropagation()}>
            <TuffShell>
              <TuffShellHeader
                icon={
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                }
                title="Importar Build PoB2 / .build"
                subtitle="Código Base64, link pobb.in ou arquivo .build / .xml"
                aside={
                  <button
                    type="button"
                    className="stg-close-btn"
                    title="Fechar"
                    aria-label="Fechar"
                    onClick={() => setShowPobModal(false)}
                  >
                    ×
                  </button>
                }
              />
              <TuffPanel>
                <p className="muted" style={{ fontSize: 12, margin: "0 0 10px" }}>
                  Cole um <strong>código de compartilhamento do PoB2</strong>, um link <strong>pobb.in</strong> ou importe um arquivo <code>.build</code> / <code>.xml</code> para comparar upgrades direto no overlay.
                </p>
                <textarea
                  className="input mono"
                  rows={4}
                  style={{ width: "100%", resize: "vertical", marginBottom: 12 }}
                  placeholder="Cole aqui o link pobb.in/xxxx ou o código Base64 do Path of Building 2..."
                  value={pobInput}
                  onChange={(e) => setPobInput(e.target.value)}
                />
                <div className="row space-between">
                  <button
                    type="button"
                    className="btn"
                    onClick={async () => {
                      const res = await window.luminarch.importDotBuild();
                      if (res.ok) {
                        setShowPobModal(false);
                        setNotice({ text: `Build "${res.name}" importada!`, type: "info" });
                      } else if (res.error && res.error !== "Importação cancelada.") {
                        setNotice({ text: res.error, type: "err" });
                      }
                    }}
                  >
                    Abrir arquivo (.build / .xml)
                  </button>
                  <button
                    type="button"
                    className="btn primary"
                    disabled={pobBusy || !pobInput.trim()}
                    onClick={async () => {
                      setPobBusy(true);
                      const res = await window.luminarch.importPob2(pobInput);
                      setPobBusy(false);
                      if (res.ok) {
                        setShowPobModal(false);
                        setNotice({
                          text: `PoB2 "${res.name}" importado (${res.slotCount ?? 0} slots mapeados)!`,
                          type: "info"
                        });
                      } else {
                        setNotice({ text: res.error ?? "Erro ao importar PoB2.", type: "err" });
                      }
                    }}
                  >
                    {pobBusy ? "Importando..." : "Importar código / link"}
                  </button>
                </div>
              </TuffPanel>
            </TuffShell>
          </div>
        </div>
      )}

      {/* MODAL DE PERSONAGEM */}
      {showCharModal && (
        <div className="modal-backdrop" onClick={() => setShowCharModal(false)}>
          <div className="modal-shell-wrap modal-char" onClick={(e) => e.stopPropagation()}>
            <TuffShell>
              <TuffShellHeader
                icon={
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                }
                title={editingCharId ? "Editar personagem" : "Novo personagem"}
                subtitle="Classe, ascendência e skill principal usadas no MCP"
                aside={
                  <button
                    type="button"
                    className="stg-close-btn"
                    title="Fechar"
                    aria-label="Fechar"
                    onClick={() => setShowCharModal(false)}
                  >
                    ×
                  </button>
                }
              />
              <TuffPanel>
                <form onSubmit={handleSaveCharacter} style={{ display: "grid", gap: 16 }}>
                  <div style={{ display: "grid", gap: 6 }}>
                    <span className="status-label">Nome e Nível</span>
                    <div className="row">
                      <input
                        className="input"
                        style={{ flex: 1 }}
                        placeholder="Nome do personagem"
                        value={charName}
                        onChange={(e) => setCharName(e.target.value)}
                        required
                      />
                      <input
                        className="input"
                        style={{ width: 84 }}
                        type="number"
                        min={1}
                        max={100}
                        placeholder="Nível"
                        value={charLevel}
                        onChange={(e) => setCharLevel(e.target.value)}
                      />
                    </div>
                  </div>

                  <div style={{ display: "grid", gap: 6 }}>
                    <span className="status-label">Classe (Path of Exile 2)</span>
                    <div className="class-grid">
                      {POE2_CLASSES.map((cls) => {
                        const selected = cls.id === charClass;
                        return (
                          <button
                            key={cls.id}
                            type="button"
                            className={`class-option class-option-card ${selected ? "selected" : ""}`}
                            onClick={() => {
                              setCharClass(cls.id);
                              setCharAscendancy("");
                            }}
                          >
                            <ClassCrest className={cls.id} variant="banner" />
                            <div className="class-option-text">
                              <div className="class-option-name">{cls.nameEn}</div>
                              {cls.namePt !== cls.nameEn && (
                                <div className="class-option-attr">{cls.namePt}</div>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{ display: "grid", gap: 6 }}>
                    <span className="status-label">Ascendência (opcional)</span>
                    <div className="row" style={{ gap: 8 }}>
                      <button
                        type="button"
                        className={`class-option class-option-plain ${charAscendancy === "" ? "selected" : ""}`}
                        onClick={() => setCharAscendancy("")}
                      >
                        <span className="class-option-name">Sem ascendência</span>
                      </button>
                      {selectedClassInfo.ascendancies.map((asc) => (
                        <button
                          type="button"
                          key={asc}
                          className={`class-option class-option-card class-option-asc ${charAscendancy === asc ? "selected" : ""}`}
                          onClick={() => setCharAscendancy(asc)}
                        >
                          <ClassCrest className={selectedClassInfo.id} ascendancy={asc} variant="banner" />
                          <span className="class-option-name class-option-text">{asc}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: "grid", gap: 6 }}>
                    <span className="status-label">Skill principal (autocomplete)</span>
                    <div className="autocomplete-wrap">
                      <input
                        className="input"
                        style={{ width: "100%" }}
                        placeholder="Digite o nome da skill em EN ou PT..."
                        value={charSkill}
                        onFocus={() => setSkillFocused(true)}
                        onBlur={() => setTimeout(() => setSkillFocused(false), 150)}
                        onChange={(e) => {
                          setCharSkill(e.target.value);
                          setSkillFocused(true);
                        }}
                      />
                      {skillFocused && skillSuggestions.length > 0 && (
                        <div className="autocomplete-list">
                          {skillSuggestions.map((sk) => (
                            <button
                              key={sk.en}
                              type="button"
                              className="autocomplete-item"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setCharSkill(sk.en);
                                setSkillFocused(false);
                              }}
                            >
                              <span>{sk.en}</span>
                              <span className="muted">{sk.pt}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="row" style={{ justifyContent: "flex-end", marginTop: 4 }}>
                    <button className="btn" type="button" onClick={() => setShowCharModal(false)}>
                      Cancelar
                    </button>
                    <button className="btn primary" type="submit">
                      Salvar personagem
                    </button>
                  </div>
                </form>
              </TuffPanel>
            </TuffShell>
          </div>
        </div>
      )}

      <footer className="footer">
        Módulos e catálogo: Guia do Exilado (MIT, zahduk) · Não afiliado à Grinding Gear Games.
      </footer>
      </div>
    </div>
  );
}
