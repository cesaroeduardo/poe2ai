import { RefreshActionButton } from "./RefreshActionButton";
import { getShortcutBindings, shortcutLabel } from "../shared/shortcuts";
import React, { useEffect, useMemo, useState } from "react";
import { SurfaceNotice, type NoticeTone } from "./SurfaceNotice";
import { EmptyState } from "./EmptyState";
import { TuffTextField } from "./FormControls";
import skillsSeed from "../vendor/guia/skills-seed.json";
import { launchSkillEntries } from "../shared/poe2-launch-gems";
import { findPoe2Class, POE2_CLASSES } from "../shared/poe2-classes";
import { type CompanionCharacter, type CompanionSlot, type CompanionSnapshot } from "../shared/types";
import { ClassCrest } from "./ClassCrest";
import { CharacterSwitcher } from "./CharacterSwitcher";
import { CharacterDeleteDialog } from "./CharacterDeleteDialog";
import appIconUrl from "../build/tray-icon.png";
import authLogoUrl from "../build/icon.png";
import { CraftPanel } from "./CraftPanel";
import { InventoryPaperdoll } from "./InventoryPaperdoll";
import { BuildComparatorPanel } from "./PobComparatorPanel";
import { SessionPanel } from "./SessionPanel";
import { CastlesPanel } from "./CastlesPanel";
import { HomeSessionOverview } from "./HomeSessionOverview";
import { BuildGearMatch } from "./BuildGearMatch";
import { FileTextIcon, PlusIcon, SigmaIcon, TrashIcon } from "./BuildIcons";
import { KeyCombo } from "./KeyHint";
import "./build-workspace.css";
import { CharacterBuildDialog } from "./CharacterBuildDialog";
import { SettingsDialog } from "./SettingsDialog";
import { TuffPanel, TuffShell, TuffShellHeader } from "./Surface";
import { EconomyAndPricePanel, RegexGeneratorPanel, WaystoneAlertCard } from "./ToolsPanel";
import { playUiSound, setSoundsEnabled } from "./ui-sounds";
import "./auth-screen.css";

type SkillEntry = { en: string; pt: string };
const seededSkills = (skillsSeed as { skills: SkillEntry[] }).skills ?? [];
const seededNames = new Set(seededSkills.map((skill) => skill.en.toLowerCase()));
const ALL_SKILLS = [
  ...seededSkills,
  ...launchSkillEntries().filter((skill) => !seededNames.has(skill.en.toLowerCase()))
];

function formatTime(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function App() {
  const [snapshot, setSnapshot] = useState<CompanionSnapshot | null>(null);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [useLinkCode, setUseLinkCode] = useState(false);
  const [showLoginEntry, setShowLoginEntry] = useState(false);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [linkCodeInput, setLinkCodeInput] = useState("");
  const [notice, setNotice] = useState<{ text: string; type: NoticeTone } | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState<"main" | "session" | "economy" | "castles" | "regex" | "craft" | "pob2">("main");
  const [buildSection, setBuildSection] = useState<"overview" | "comparison">("overview");
  const [showCharModal, setShowCharModal] = useState(false);
  const [characterToDelete, setCharacterToDelete] = useState<CompanionCharacter | null>(null);
  const [buildDialog, setBuildDialog] = useState<"details" | "import" | "create" | null>(null);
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
      if (tab === "build-overview") {
        setBuildSection("overview");
        setActiveTab("pob2");
        return;
      }
      if (tab === "pob2") setBuildSection("comparison");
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

  const linked = snapshot?.linkStatus.linked;
  useEffect(() => {
    if (linked !== false) return;
    setShowLoginEntry(true);
    setShowSettings(false);
    setShowCharModal(false);
    setCharacterToDelete(null);
    setBuildDialog(null);
    setActiveTab("main");
    setAuthMode("signin");
    setUseLinkCode(false);
    setAuthEmail("");
    setAuthPassword("");
    setLinkCodeInput("");
    setNotice(null);
  }, [linked]);

  useEffect(() => {
    if (!showLoginEntry || !linked) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) {
      setShowLoginEntry(false);
      return;
    }
    const cancelEntry = () => { if (motion.matches) setShowLoginEntry(false); };
    motion.addEventListener("change", cancelEntry);
    return () => motion.removeEventListener("change", cancelEntry);
  }, [showLoginEntry, linked]);

  const activeCharacterId = snapshot?.activeCharacter?.id;
  useEffect(() => { setBuildDialog(null); }, [activeCharacterId]);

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
      setNotice({ text: res.error ?? "Não foi possível entrar na conta.", type: "error" });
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
      type: "success"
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
      setNotice({ text: res.error ?? "Não foi possível vincular.", type: "error" });
      return;
    }
    setLinkCodeInput("");
    setNotice({ text: "PC vinculado com sucesso ao Luminarch!", type: "success" });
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
      setNotice({ text: res.error ?? "Erro ao salvar personagem.", type: "error" });
      return;
    }
    setShowCharModal(false);
  }

  async function handlePasteToSlot(slot: CompanionSlot, rawText?: string) {
    const res = await window.luminarch.pasteItemToSlot(slot, rawText);
    if (!res.ok) {
      playUiSound("error");
      setNotice({ text: res.error ?? "Não foi possível colar o item no slot.", type: "error" });
      return;
    }
    playUiSound("success");
    setNotice({ text: `Item salvo no slot ${slot} e enfileirado para o MCP.`, type: "success" });
  }

  async function handleRemoveFromSlot(slot: CompanionSlot) {
    const res = await window.luminarch.removeItemFromSlot(slot);
    if (!res.ok) {
      setNotice({ text: res.error ?? "Não foi possível remover o item do slot.", type: "error" });
      return;
    }
    setNotice({ text: `Item removido do slot ${slot}.`, type: "success" });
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
    hasUnassignedBuild,
    sessionStats,
    updateStatus,
    settings
  } = snapshot;
  const buildOverlayShortcut = getShortcutBindings(settings).buildOverlay;


  if (!linkStatus.linked) {
    return (
      <div className="app-frame auth-frame">
        <div className="win-titlebar">
          <img className="win-titlebar-icon" src={appIconUrl} alt="" />
          <span className="win-titlebar-text">Luminarch Companion</span>
        </div>
        <main className="auth-screen">
          <TuffShell className="auth-shell">
            <div className="auth-logo">
              <img src={authLogoUrl} width={48} height={48} alt="Luminarch" />
            </div>
            <TuffShellHeader
              title={useLinkCode ? "Vincular este PC" : authMode === "signup" ? "Criar conta" : "Entrar na sua conta"}
              subtitle={useLinkCode ? "Use o código gerado no dashboard do Luminarch." : "Conecte sua conta para usar o Luminarch Companion."}
            />
            <TuffPanel className="auth-panel">
              {notice && <SurfaceNotice tone={notice.type} live onDismiss={() => setNotice(null)}>{notice.text}</SurfaceNotice>}
              {useLinkCode ? (
                <form key="link-code" onSubmit={handleLinkCode} className="auth-form" aria-label="Vincular com código">
                  <TuffTextField
                    aria-label="Código de vínculo"
                    className="mono"
                    placeholder="Código de vínculo (ex: ABCD-1234)"
                    value={linkCodeInput}
                    onChange={(e) => setLinkCodeInput(e.target.value)}
                    autoComplete="off"
                    required
                  />
                  <button className="btn primary" type="submit" disabled={busy || !linkCodeInput.trim()}>
                    {busy ? "Vinculando…" : "Vincular este PC"}
                  </button>
                  <button className="btn" type="button" onClick={() => void window.luminarch.openDashboard()} disabled={busy}>
                    Abrir dashboard para obter código
                  </button>
                </form>
              ) : (
                <form key="password" onSubmit={handlePasswordAuth} className="auth-form" aria-label={authMode === "signin" ? "Entrar" : "Criar conta"}>
                  <TuffTextField aria-label="E-mail" type="email" autoComplete="email" placeholder="Seu e-mail"
                    value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} required/>
                  <TuffTextField aria-label="Senha" type="password"
                    autoComplete={authMode === "signin" ? "current-password" : "new-password"}
                    placeholder={authMode === "signin" ? "Sua senha" : "Crie uma senha (mín. 6 caracteres)"}
                    minLength={6} value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} required/>
                  <button className="btn primary" type="submit" disabled={busy || !authEmail.trim() || authPassword.length < 6}>
                    {busy ? "Conectando…" : authMode === "signin" ? "Entrar e conectar PC" : "Criar conta e conectar PC"}
                  </button>
                </form>
              )}
              <div className="auth-options">
                {!useLinkCode && <button type="button" className="btn" disabled={busy} onClick={() => {
                  setAuthMode(authMode === "signin" ? "signup" : "signin");
                  setNotice(null);
                }}>{authMode === "signin" ? "Criar conta" : "Já tenho conta"}</button>}
                <button type="button" className="btn" disabled={busy} onClick={() => {
                  setUseLinkCode(!useLinkCode);
                  setAuthPassword("");
                  setLinkCodeInput("");
                  setNotice(null);
                }}>{useLinkCode ? "Voltar ao login" : "Usar código de vinculação"}</button>
              </div>
            </TuffPanel>
          </TuffShell>
        </main>
      </div>
    );
  }

  return (
    <div className="app-frame">
      <div className="win-titlebar">
        <img className="win-titlebar-icon" src={appIconUrl} alt="" />
        <span className="win-titlebar-text">Luminarch Companion</span>

        {updateStatus.available && updateStatus.latestVersion && (
          <button
            type="button"
            className="btn primary win-titlebar-update"
            disabled={updateStatus.installing || updateStatus.downloading}
            title="Atualização do Luminarch"
            onClick={() => {
              if (updateStatus.readyToInstall) void window.luminarch.installUpdate();
              else if (updateStatus.downloadUrl) void window.luminarch.downloadUpdate();
              else void window.luminarch.openUpdateDownload();
            }}
          >
            {updateStatus.installing ? "Instalando…"
              : updateStatus.downloading ? `Baixando ${updateStatus.downloadProgress}%`
                : updateStatus.readyToInstall ? "Reiniciar e atualizar"
                  : updateStatus.downloadUrl ? "Atualizar agora" : "Ver atualização"}
          </button>
        )}
      </div>
      <div className={`app-shell${showLoginEntry ? " login-entry" : ""}`}>
      <header className="header" onAnimationEnd={(event) => {
        if (event.target === event.currentTarget && event.animationName === "login-chrome-enter") setShowLoginEntry(false);
      }}>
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
            className={`tab-btn ${activeTab === "castles" ? "active" : ""}`}
            aria-current={activeTab === "castles" ? "page" : undefined}
            onClick={() => setActiveTab("castles")}
          >
            Castelos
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
            onClick={() => {
              if (activeTab !== "pob2") setBuildSection("overview");
              setActiveTab("pob2");
            }}
          >
            Build
          </button>
        </nav>

        <div className="row" style={{ gap: 6 }}>
          <RefreshActionButton
            type="button"
            className="icon-btn"
            title={syncStatus.syncing ? "Sincronizando..." : "Sincronizar agora"}
            aria-label="Sincronizar agora"
            aria-busy={syncStatus.syncing}
            onClick={() => void window.luminarch.syncNow()}
            disabled={syncStatus.syncing || !linkStatus.linked}
          />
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
        <SurfaceNotice tone={notice.type} live onDismiss={() => setNotice(null)}>
          {notice.text}
        </SurfaceNotice>
      )}

      {activeTab === "session" && <SessionPanel session={sessionStats} />}

      {activeTab === "economy" && (
        <EconomyAndPricePanel lastItem={lastItem} onNotify={(text, type) => setNotice({ text, type })} />
      )}

      {activeTab === "castles" && <CastlesPanel />}

      {activeTab === "regex" && (
        <RegexGeneratorPanel shortcut={getShortcutBindings(settings).quickRegex} defaultLang={settings.gameLang} onNotify={(text, type) => setNotice({ text, type })} />
      )}

      {activeTab === "craft" && <CraftPanel lastItem={lastItem} autoLoadSignal={craftAutoLoad} />}

      {activeTab === "pob2" && (
        <div className="build-tab">
          <TuffShell className="build-workspace">
            <TuffShellHeader
              icon={<FileTextIcon size={16} />}
              title="Build"
              subtitle={activeCharacter ? "Planejamento e comparação para " + activeCharacter.name : "Monte e acompanhe a build do seu personagem."}
              aside={
                <button
                  type="button"
                  className="btn build-btn-icon"
                  disabled={!settings.overlayEnabled || !importedBuild}
                  title={!settings.overlayEnabled ? "Ative os overlays em Configurações." : !importedBuild ? "Vincule uma build ao personagem primeiro." : undefined}
                  onClick={() => void window.luminarch.toggleBuildOverlay().catch(() =>
                    setNotice({ text: "Não foi possível abrir o overlay da build.", type: "error" })
                  )}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="14" rx="2" />
                    <path d="M11 21h2M13 18v3M7 8h10M7 12h7" />
                  </svg>
                  Overlay da build
                  {buildOverlayShortcut && <KeyCombo keys={shortcutLabel(buildOverlayShortcut)} size="xs" />}
                </button>
              }
            />
            <TuffPanel className="build-workspace-nav-panel">
              <nav className="build-workspace-nav" aria-label="Áreas da build">
                <button type="button" aria-pressed={buildSection === "overview"} onClick={() => setBuildSection("overview")}>
                  <FileTextIcon /> Minha build
                </button>
                <button type="button" aria-pressed={buildSection === "comparison"} onClick={() => setBuildSection("comparison")}>
                  <SigmaIcon /> Comparador
                </button>
              </nav>
            </TuffPanel>
          </TuffShell>
          {buildSection === "comparison" && (
            <BuildComparatorPanel lastItem={lastItem} equippedGear={equippedGear} importedBuild={importedBuild} />
          )}
          <div className="build-workspace-content" hidden={buildSection !== "overview"}>
            {activeCharacter ? (
              <CharacterBuildDialog key={activeCharacter.id} inline character={activeCharacter} build={importedBuild}
                gear={equippedGear} hasUnassignedBuild={hasUnassignedBuild} initialMode="details" active={buildSection === "overview"} />
            ) : (
              <TuffShell>
                <TuffShellHeader title="Detalhes da Build" />
                <TuffPanel>
                  <EmptyState compact title="Nenhum personagem ativo" description="Crie um personagem para importar e acompanhar a build."
                    action={{ label: "Criar personagem", onClick: openNewCharModal }} />
                </TuffPanel>
              </TuffShell>
            )}
          </div>
        </div>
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
                  <EmptyState compact icon="area" title="Nenhuma área registrada"
                    description={logStatus.ok ? "Entre numa área no jogo para começar a registrar." : "Em Configurações → Idioma, indique o arquivo do jogo."}/>
                )}
              </TuffPanel>
            </TuffShell>

            <HomeSessionOverview session={sessionStats} mode={settings.homeChartsMode} />
          </div>
          <div className="home-col">
            {/* PERSONAGEM ATUAL */}
            <TuffShell className="home-character-shell">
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
                      <CharacterSwitcher characters={characters.filter((c) => c.id !== activeCharacter.id)}
                        onSelect={(id) => window.luminarch.selectActiveCharacter(id)}
                        onDelete={setCharacterToDelete}
                        onError={() => setNotice({ text: "Não foi possível trocar o personagem.", type: "error" })} />
                    )}
                    {activeCharacter && (
                      <button className="btn" onClick={openEditCharModal}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                          <path d="m15 5 4 4" />
                        </svg>
                        <span>Editar</span>
                      </button>
                    )}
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
                      <div className="tuff-char-actions">
                      {importedBuild ? (
                        <BuildGearMatch build={importedBuild} gear={equippedGear} onOpen={() => setBuildDialog("details")} />
                      ) : (
                        <>
                          <button type="button" className="btn primary build-btn-icon" aria-haspopup="dialog" onClick={() => setBuildDialog("create")}>
                            <PlusIcon size={13} />
                            Criar build
                          </button>
                          <button type="button" className="btn" aria-haspopup="dialog" onClick={() => setBuildDialog("import")}>
                            Importar build
                          </button>
                        </>
                      )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <EmptyState compact title="Nenhum personagem ativo" description="Crie um personagem para acompanhar a build e os equipamentos."/>
                )}

              </TuffPanel>
            </TuffShell>

            {/* INVENTÁRIO */}
            <InventoryPaperdoll
              key={activeCharacter?.id ?? "none"}
              equippedGear={equippedGear}
              hasActiveCharacter={Boolean(activeCharacter)}
              characterClass={activeCharacter?.class}
              characterAscendancy={activeCharacter?.ascendancy}
              lastItem={lastItem}
              onPasteToSlot={handlePasteToSlot}
              onRemoveFromSlot={handleRemoveFromSlot}
              onCreateCharacter={openNewCharModal}
            />
          </div>
        </div>
      )}

      {/* DIALOG DE CONFIGURAÇÕES (estilo TrueDiv v1.2) */}
      <SettingsDialog open={showSettings} snapshot={snapshot} onClose={() => setShowSettings(false)} />

      {buildDialog && activeCharacter && (
        <CharacterBuildDialog key={activeCharacter.id} character={activeCharacter} build={importedBuild}
          gear={equippedGear} hasUnassignedBuild={hasUnassignedBuild}
          initialMode={buildDialog} onClose={() => setBuildDialog(null)} />
      )}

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
                      <TuffTextField
                        aria-label="Nome do personagem"
                        style={{ flex: 1 }}
                        placeholder="Nome do personagem"
                        value={charName}
                        onChange={(e) => setCharName(e.target.value)}
                        required
                      />
                      <TuffTextField
                        aria-label="Nível do personagem"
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
                      <TuffTextField
                        aria-label="Skill principal"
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
                    {activeCharacter && editingCharId === activeCharacter.id && (
                      <button
                        type="button"
                        className="btn danger char-delete-icon char-delete-edit"
                        title="Excluir personagem"
                        aria-label="Excluir personagem"
                        aria-haspopup="dialog"
                        onClick={() => setCharacterToDelete(activeCharacter)}
                      >
                        <TrashIcon />
                      </button>
                    )}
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

      {characterToDelete && (
        <CharacterDeleteDialog
          character={characterToDelete}
          onClose={() => setCharacterToDelete(null)}
          onDeleted={() => {
            if (editingCharId === characterToDelete.id) {
              setShowCharModal(false);
              setEditingCharId(undefined);
            }
            setCharacterToDelete(null);
            setNotice({ text: "Personagem excluído do Companion.", type: "success" });
          }}
        />
      )}

      <footer className="footer">
        {(activeTab === "economy" || activeTab === "regex" || activeTab === "craft" || activeTab === "pob2") && (
          <>Módulos e catálogo: Guia do Exilado (MIT, zahduk) · </>
        )}
        Não afiliado à Grinding Gear Games.
      </footer>
      </div>
    </div>
  );
}
