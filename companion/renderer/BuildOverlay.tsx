import React, { useEffect, useMemo, useState } from "react";
import { getBuildGearMatches } from "../shared/build-gear-match";
import { getShortcutBindings, shortcutLabel } from "../shared/shortcuts";
import type { CompanionSlot, CompanionSnapshot, ImportedDotBuild, PobSkillSet } from "../shared/types";
import { EmptyState } from "./EmptyState";
import { TuffSelect } from "./FormControls";
import { KeyCombo } from "./KeyHint";
import { StatusPill } from "./StatusPill";
import { TuffPanel, TuffShell, TuffShellHeader } from "./Surface";
import "./build-overlay.css";

const SLOT_LABEL: Record<CompanionSlot, string> = {
  Weapon: "Arma I", Offhand: "Mão secundária I", Weapon2: "Arma II", Offhand2: "Mão secundária II",
  Helm: "Elmo", BodyArmour: "Peitoral", Gloves: "Luvas", Boots: "Botas", Amulet: "Amuleto",
  Ring: "Anel I", Ring2: "Anel II", Belt: "Cinto", Flask: "Frasco I", Flask2: "Frasco II",
  Charm: "Talismã I", Charm2: "Talismã II", Charm3: "Talismã III"
};

const SECTIONS = [
  { id: "skills", label: "Gemas" },
  { id: "gear", label: "Equipamentos" },
  { id: "notes", label: "Passivas e notas" }
] as const;

function SkillGroups({ build, selected }: { build: ImportedDotBuild; selected?: PobSkillSet }) {
  const groups = selected?.groups.filter(group => group.enabled && group.gems.some(gem => gem.enabled)) ?? [];
  if (!groups.length) {
    const skills = selected ? [] : [...new Set([build.mainSkill, ...build.skills].filter(Boolean))];
    return skills.length > 0 ? (
      <ul className="build-hud-card-list">
        {skills.map(name => <li key={name} className="build-hud-card">{name}</li>)}
      </ul>
    ) : <EmptyState compact title="Nenhuma gema neste conjunto" description="Edite a build no Companion para adicionar gemas." />;
  }

  const sorted = [...groups].sort((a, b) => Number(Boolean(b.mainActiveSkill)) - Number(Boolean(a.mainActiveSkill)));
  return <ol className="build-hud-card-list">
    {sorted.map((group, index) => {
      const gems = group.gems.filter(gem => gem.enabled);
      const title = group.label.trim() || "Grupo " + (index + 1);
      return <li key={index} className="build-hud-card">
        <div className="build-hud-card-head">
          <strong>{title}</strong>
          {group.mainActiveSkill && <StatusPill size="sm" tone="brand">Principal</StatusPill>}
          {group.weaponSet && group.weaponSet !== "all" && <StatusPill size="sm">{group.weaponSet === "set1" ? "Arma I" : "Arma II"}</StatusPill>}
        </div>
        <ul className="build-hud-gems">
          {gems.map((gem, i) => <li key={i}>
            <span>{gem.name}</span>
            {gem.level != null && <small>Nível {gem.level}{gem.quality ? " · " + gem.quality + "% qualidade" : ""}</small>}
          </li>)}
        </ul>
      </li>;
    })}
  </ol>;
}

function BuildContent({ build, snapshot }: { build: ImportedDotBuild; snapshot: CompanionSnapshot }) {
  const [section, setSection] = useState<(typeof SECTIONS)[number]["id"]>("skills");
  const [pickedSet, setPickedSet] = useState<string>();
  const sets = build.skillSets ?? [];
  const set = sets.find(entry => entry.id === pickedSet)
    ?? sets.find(entry => entry.id === build.activeSkillSet) ?? sets[0];
  const gear = useMemo(() => getBuildGearMatches(build, snapshot.equippedGear), [build, snapshot.equippedGear]);
  const specs = build.passiveSpecs?.filter(spec => spec.nodes.length) ?? [];
  const notes = build.notes.filter(note => note.trim());
  return <>
    <div className="build-hud-meta">
      {snapshot.activeCharacter?.name && <span>{snapshot.activeCharacter.name}</span>}
      {(build.ascendancy || build.className) && <StatusPill size="sm">{build.ascendancy || build.className}</StatusPill>}
      {build.level != null && <StatusPill size="sm">Nível-alvo {build.level}</StatusPill>}
      {build.mainSkill && <StatusPill size="sm" tone="brand">{build.mainSkill}</StatusPill>}
    </div>
    <div className="build-hud-sections" role="group" aria-label="Seções da build">
      {SECTIONS.map(tab => <button type="button" key={tab.id} aria-pressed={section === tab.id}
        onClick={() => setSection(tab.id)}>{tab.label}</button>)}
    </div>
    <div className="build-hud-scroll" key={section}>
      {section === "skills" && <>
        {sets.length > 1 && <TuffSelect className="build-hud-pick" aria-label="Conjunto de gemas"
          value={set?.id} onChange={event => setPickedSet(event.currentTarget.value)}>
          {sets.map(entry => <option key={entry.id} value={entry.id}>{entry.title || "Conjunto " + entry.id}</option>)}
        </TuffSelect>}
        <SkillGroups build={build} selected={set} />
      </>}
      {section === "gear" && (gear.length ? (
        <ul className="build-hud-card-list">
          {gear.map(({ slot, target, equipped, matched, total, attributes }) => <li className="build-hud-card" key={slot}>
            <div className="build-hud-card-head">
              <small>{SLOT_LABEL[slot]}</small>
              {equipped && <StatusPill size="sm" tone={matched === total ? "positive" : "neutral"}>{Math.round(matched * 100 / total)}% match</StatusPill>}
            </div>
            <strong>{target.name}</strong>
            {attributes.length > 0 && <ul className="build-hud-attributes">{attributes.map((attribute, i) => <li key={i}>{attribute.text}</li>)}</ul>}
          </li>)}
        </ul>
      ) : <EmptyState compact title="Sem equipamentos-alvo" description="A build ativa não tem equipamento de referência." />)}
      {section === "notes" && (specs.length || notes.length ? <>
        {specs.length > 0 && <ul className="build-hud-card-list" aria-label="Árvores de passivas">
          {specs.map((spec, i) => <li className="build-hud-card" key={i}>
            <div className="build-hud-card-head"><strong>{spec.title || "Árvore de passivas"}</strong><StatusPill size="sm">{spec.nodes.length} nós</StatusPill></div>
          </li>)}
        </ul>}
        {notes.length > 0 && <div className="build-hud-notes">
          {notes.map((note, i) => <p key={i}>{note}</p>)}
        </div>}
      </> : <EmptyState compact title="Sem passivas ou notas" description="A build ativa não tem passivas ou notas registradas." />)}
    </div>
  </>;
}

export function BuildOverlay({ snapshot }: { snapshot: CompanionSnapshot }) {
  const { importedBuild: build, activeCharacter, settings, linkStatus } = snapshot;
  const shortcut = getShortcutBindings(settings).buildOverlay;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      void window.luminarch.hideOverlay("build");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!linkStatus.linked || !settings.overlayEnabled) return null;
  return <div className="build-hud" style={{ opacity: settings.overlayOpacity ?? .92 }}>
    <TuffShell className="build-hud-shell">
      <TuffShellHeader
        icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1m0-14c3-2 6-2 9-1v14c-3-1-6-1-9 1m0-14v14"/></svg>}
        title={build?.name || "Minha build"} subtitle={build ? "Minha build" : activeCharacter?.name}
        titleAddon={shortcut ? <KeyCombo size="xs" keys={shortcutLabel(shortcut)} /> : undefined}
        aside={<button type="button" className="stg-close-btn" onClick={() => void window.luminarch.hideOverlay("build")}
          aria-label="Fechar overlay da build">×</button>}
      />
      <TuffPanel className="build-hud-panel">
        {build ? <BuildContent key={activeCharacter?.id + ":" + (build.id ?? build.importedAt)} build={build} snapshot={snapshot} />
          : <div className="build-hud-scroll"><EmptyState compact title="Nenhuma build vinculada"
            description="Crie ou importe uma build para o personagem ativo na aba Build." /></div>}
        <footer className="build-hud-footer">
          <span>Não afiliado à Grinding Gear Games</span>
          <button type="button" className="btn" onClick={() => void window.luminarch.openBuildOverview()}>Abrir no Companion</button>
        </footer>
      </TuffPanel>
    </TuffShell>
  </div>;
}
