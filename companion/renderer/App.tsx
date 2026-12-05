import React, { useEffect, useMemo, useState } from "react";
import skillsSeed from "../vendor/guia/skills-seed.json";
import { findPoe2Class, POE2_CLASSES } from "../shared/poe2-classes";
import { type CompanionSlot, type CompanionSnapshot } from "../shared/types";
import { ClassCrest } from "./ClassCrest";
import { CraftPanel } from "./CraftPanel";
import { InventoryPaperdoll } from "./InventoryPaperdoll";
import { SessionPanel } from "./SessionPanel";
import { EconomyAndPricePanel, RegexGeneratorPanel, WaystoneAlertCard } from "./ToolsPanel";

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
  const [activeTab, setActiveTab] = useState<"main" | "session" | "economy" | "regex" | "craft">("main");
  const [showCharModal, setShowCharModal] = useState(false);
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
    return unsub;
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
      setNotice({ text: res.error ?? "Não foi possível colar o item no slot.", type: "err" });
      return;
    }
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
    <div className="app-shell">
      <header className="header">
        <div>
          <h1 className="brand-title">LUMINARCH COMPANION</h1>
          <p className="brand-sub">v{snapshot.appVersion} · sem overlay · leitura local</p>
        </div>
        <div className="row">
          <button
            className="btn"
            onClick={() => void window.luminarch.syncNow()}
            disabled={syncStatus.syncing || !linkStatus.linked}
          >
            {syncStatus.syncing ? "Sincronizando..." : "Sincronizar"}
          </button>
          <button className="btn" onClick={() => setShowSettings((v) => !v)}>
            {showSettings ? "Fechar" : "Ajustes"}
          </button>
        </div>
      </header>

      <div className="divider" />

      <nav className="tab-bar">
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
      </nav>

      {notice && <div className={`alert ${notice.type}`}>{notice.text}</div>}

      {updateStatus.available && updateStatus.latestVersion && (
        <div className="alert info" style={{ marginTop: 0 }}>
          <div className="row space-between">
            <span>
              Nova versão disponível: <strong>v{updateStatus.latestVersion}</strong>
            </span>
            <button
              type="button"
              className="btn primary"
              onClick={() => void window.luminarch.openUpdateDownload()}
            >
              Baixar atualização
            </button>
          </div>
        </div>
      )}

      {activeTab === "session" && <SessionPanel session={sessionStats} />}

      {activeTab === "economy" && (
        <EconomyAndPricePanel lastItem={lastItem} onNotify={(text, type) => setNotice({ text, type })} />
      )}

      {activeTab === "regex" && (
        <RegexGeneratorPanel defaultLang={settings.gameLang} onNotify={(text, type) => setNotice({ text, type })} />
      )}

      {activeTab === "craft" && <CraftPanel lastItem={lastItem} />}

      {activeTab === "main" && (
        <>
          {lastWaystoneCheck?.isWaystone && <WaystoneAlertCard check={lastWaystoneCheck} />}

          {/* 1. STATUS */}
      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Status</h2>
          <span className={`badge ${linkStatus.linked ? "ok" : linkStatus.revoked ? "err" : "warn"}`}>
            {linkStatus.linked ? "Vinculado" : linkStatus.revoked ? "Revogado" : "Não vinculado"}
          </span>
        </div>

        <div className="status-grid">
          {linkStatus.linked && linkStatus.email && (
            <div className="status-row" style={{ gridColumn: "1 / -1" }}>
              <div className="status-label">Conta conectada</div>
              <div className="status-value mono">{linkStatus.email}</div>
            </div>
          )}

          <div className="status-row">
            <div className="status-label">Client.txt</div>
            <div className="status-value">
              <span className={`badge ${logStatus.ok ? "ok" : "err"}`}>
                {logStatus.ok ? "Encontrado" : "Não encontrado"}
              </span>
            </div>
          </div>

          <div className="status-row">
            <div className="status-label">OAuth GGG</div>
            <div className="status-value">
              <span className={`badge ${gggStatus.authenticated ? "ok" : ""}`}>
                {gggStatus.authenticated ? gggStatus.accountName ?? "Autenticado" : "Opcional"}
              </span>
            </div>
          </div>

          <div className="status-row">
            <div className="status-label">Fila offline (outbox)</div>
            <div className="status-value mono">{syncStatus.pendingOps} pendente(s)</div>
          </div>

          <div className="status-row">
            <div className="status-label">Último sync</div>
            <div className="status-value mono">{formatTime(syncStatus.lastSyncAt)}</div>
          </div>
        </div>

        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn" onClick={() => void window.luminarch.detectClientLog()}>
            Detectar Client.txt
          </button>
          <button className="btn" onClick={() => void window.luminarch.pickClientLog()}>
            Escolher arquivo...
          </button>
        </div>

        {logStatus.file && (
          <p className="muted mono" style={{ margin: "8px 0 0", wordBreak: "break-all" }}>
            {logStatus.file}
          </p>
        )}

        {syncStatus.lastError && <div className="alert err">Último erro: {syncStatus.lastError}</div>}

        {!linkStatus.linked && (
          <div style={{ marginTop: 14, paddingTop: 12 }}>
            <div className="divider" style={{ marginBottom: 12 }} />
            <div className="row space-between" style={{ marginBottom: 10 }}>
              <span className="status-label">
                {authMode === "signin" ? "Entrar na sua conta Luminarch" : "Criar conta Luminarch"}
              </span>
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
            </div>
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
          </div>
        )}
      </section>

      <div className="divider" />

      {/* 2. PERSONAGEM ATUAL */}
      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Personagem atual</h2>
          <div className="row">
            {activeCharacter && (
              <button className="btn" onClick={openEditCharModal}>
                Editar
              </button>
            )}
            <button
              className="btn"
              onClick={async () => {
                const res = await window.luminarch.importDotBuild();
                if (res.ok) setNotice({ text: `Build "${res.name}" importada!`, type: "info" });
                else if (res.error && res.error !== "Importação cancelada.") setNotice({ text: res.error, type: "err" });
              }}
            >
              Importar .build
            </button>
            <button className="btn primary" onClick={openNewCharModal}>
              + Novo
            </button>
          </div>
        </div>

        {activeCharacter ? (
          <div className="row space-between">
            <div className="char-summary">
              <span className="class-crest">
                <ClassCrest className={activeCharacter.class} size={24} />
              </span>
              <div>
                <strong>{activeCharacter.name}</strong>
                <div className="muted">
                  {activeCharacter.class ?? "Classe?"}
                  {activeCharacter.ascendancy ? ` (${activeCharacter.ascendancy})` : ""} · Nv{" "}
                  {activeCharacter.level ?? "?"}
                </div>
                {activeCharacter.mainSkill && (
                  <div className="muted">Skill: {activeCharacter.mainSkill}</div>
                )}
              </div>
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
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            Nenhum personagem ativo cadastrado. Clique em <strong>+ Novo</strong> para escolher classe e skill.
          </p>
        )}

        {importedBuild && (
          <div className="pd-inspector" style={{ marginTop: 10 }}>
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
          </div>
        )}
      </section>

      <div className="divider" />

      {/* 3. ÚLTIMO MAPA / ÁREA */}
      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Último mapa / área</h2>
          {lastArea?.act && <span className="badge">Ato {lastArea.act}</span>}
        </div>

        {lastArea ? (
          <div>
            <div className="area-title">{lastArea.namePt}</div>
            <div className="muted">
              {lastArea.nameEn !== lastArea.namePt ? `${lastArea.nameEn} · ` : ""}
              ID <span className="mono">{lastArea.areaId}</span>
              {lastArea.areaLevel ? ` · Nível ${lastArea.areaLevel}` : ""} · Entrou às{" "}
              <span className="mono">{formatTime(lastArea.observedAt)}</span>
            </div>
          </div>
        ) : (
          <div>
            <p className="muted" style={{ margin: 0 }}>
              Aguardando entrada em uma área no Client.txt. As missões e próximos passos aparecem no ChatGPT.
            </p>
            {logStatus.ok && !logStatus.hasObservedArea && (
              <div className="alert info">
                O log foi aberto, mas nenhuma área foi lida ainda. Entre em um mapa/zona no jogo.
              </div>
            )}
          </div>
        )}
      </section>

      <div className="divider" />

      {/* 4. INVENTÁRIO VISUAL (PAPERDOLL) */}
      <InventoryPaperdoll
        equippedGear={equippedGear}
        hasActiveCharacter={Boolean(activeCharacter)}
        gggAuthenticated={gggStatus.authenticated}
        lastItem={lastItem}
        onPasteToSlot={handlePasteToSlot}
        onRemoveFromSlot={handleRemoveFromSlot}
        onCreateCharacter={openNewCharModal}
      />
        </>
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

      {/* AJUSTES COMPACTOS */}
      {showSettings && (
        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Ajustes compactos</h2>
          </div>
          <div style={{ display: "grid", gap: 10 }}>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={settings.sendAreaHistory}
                onChange={(e) => void window.luminarch.updateSettings({ sendAreaHistory: e.target.checked })}
              />
              Enviar histórico de áreas (senão envia só a área atual)
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={settings.sendDeaths}
                onChange={(e) => void window.luminarch.updateSettings({ sendDeaths: e.target.checked })}
              />
              Enviar eventos de morte do Client.txt
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={settings.minimizeToTray}
                onChange={(e) => void window.luminarch.updateSettings({ minimizeToTray: e.target.checked })}
              />
              Minimizar para a bandeja (System Tray) ao fechar a janela
            </label>
            <div className="row space-between">
              <span className="muted">
                {updateStatus.checking
                  ? "Verificando atualizações..."
                  : updateStatus.available && updateStatus.latestVersion
                    ? `Nova versão v${updateStatus.latestVersion} disponível`
                    : updateStatus.error
                      ? `Erro ao checar: ${updateStatus.error}`
                      : `Versão atual: v${snapshot.appVersion}`}
              </span>
              <button
                type="button"
                className="btn"
                disabled={updateStatus.checking}
                onClick={() => void window.luminarch.checkForUpdates()}
              >
                {updateStatus.checking ? "Verificando..." : "Verificar atualizações"}
              </button>
            </div>
            <div className="row">
              <span className="muted">Idioma do jogo:</span>
              <select
                className="select"
                value={settings.gameLang}
                onChange={(e) =>
                  void window.luminarch.updateSettings({
                    gameLang: e.target.value as "auto" | "pt" | "en"
                  })
                }
              >
                <option value="auto">Automático</option>
                <option value="pt">Português</option>
                <option value="en">Inglês</option>
              </select>
            </div>
            <div style={{ display: "grid", gap: 4 }}>
              <span className="muted">URL do servidor Luminarch</span>
              <input
                className="input mono"
                value={settings.apiBaseUrl}
                onChange={(e) => void window.luminarch.updateSettings({ apiBaseUrl: e.target.value })}
              />
            </div>
            <div style={{ display: "grid", gap: 4 }}>
              <span className="muted">GGG Public OAuth Client ID (PKCE, sem segredo)</span>
              <input
                className="input mono"
                placeholder="opcional"
                value={settings.gggPublicClientId}
                onChange={(e) => void window.luminarch.updateSettings({ gggPublicClientId: e.target.value })}
              />
            </div>
            {linkStatus.linked && (
              <div className="row">
                <button className="btn danger" onClick={() => void window.luminarch.unlinkDevice()}>
                  Desvincular este PC
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* MODAL DE PERSONAGEM */}
      {showCharModal && (
        <div className="modal-backdrop" onClick={() => setShowCharModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="card-head">
              <h2 className="modal-title">
                {editingCharId ? "Editar personagem" : "Novo personagem"}
              </h2>
              <button className="btn" type="button" onClick={() => setShowCharModal(false)}>
                Fechar
              </button>
            </div>

            <form onSubmit={handleSaveCharacter} style={{ display: "grid", gap: 14 }}>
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
                        className={`class-option ${selected ? "selected" : ""}`}
                        onClick={() => {
                          setCharClass(cls.id);
                          setCharAscendancy("");
                        }}
                      >
                        <span className="class-crest" style={{ width: 32, height: 32 }}>
                          <ClassCrest className={cls.id} size={20} />
                        </span>
                        <div>
                          <div className="class-option-name">{cls.nameEn}</div>
                          <div className="class-option-attr">
                            {cls.namePt} · {cls.attr}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: "grid", gap: 6 }}>
                <span className="status-label">Ascendência (opcional)</span>
                <select
                  className="select"
                  value={charAscendancy}
                  onChange={(e) => setCharAscendancy(e.target.value)}
                >
                  <option value="">Sem ascendência</option>
                  {selectedClassInfo.ascendancies.map((asc) => (
                    <option key={asc} value={asc}>
                      {asc}
                    </option>
                  ))}
                </select>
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
          </div>
        </div>
      )}

      <footer className="footer">
        Módulos e catálogo: Guia do Exilado (MIT, zahduk) · Não afiliado à Grinding Gear Games.
      </footer>
    </div>
  );
}
