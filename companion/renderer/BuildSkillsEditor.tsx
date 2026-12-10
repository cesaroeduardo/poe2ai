import React, { useState } from "react";
import { deriveBuildSkillsSummary, type ImportedDotBuild, type PobSkillSet } from "../shared/dotbuild";
import { PlusIcon, SparklesIcon, StarIcon, TrashIcon, XIcon } from "./BuildIcons";
import { EmptyState } from "./EmptyState";
import { TuffCheckbox, TuffNumberField, TuffSelect } from "./FormControls";
import { StatusPill } from "./StatusPill";
import { TuffInset } from "./Surface";
import BuildSkills, { BuildGemIcon, getGemDisplayTitle, isGemPersistent, isGemSupport } from "./BuildSkills";

type SkillGroup = PobSkillSet["groups"][number];

function ensureSkillSets(build: ImportedDotBuild): PobSkillSet[] {
  if (build.skillSets?.length) return build.skillSets;
  const fallbackGems = build.skills.map((name) => ({ name, level: 1, quality: 0, enabled: true }));
  return [
    {
      id: "1",
      title: "Principal",
      groups: fallbackGems.length
        ? [{ label: build.mainSkill || fallbackGems[0].name, enabled: true, mainActiveSkill: true, gems: fallbackGems }]
        : []
    }
  ];
}

export function BuildSkillsEditor({
  build,
  spiritPool,
  onChange
}: {
  build: ImportedDotBuild;
  spiritPool: number;
  onChange: (updater: (current: ImportedDotBuild) => ImportedDotBuild) => void;
}) {
  const sets = ensureSkillSets(build);
  const activeSetId = sets.find((s) => s.id === build.activeSkillSet)?.id ?? sets[0].id;
  const activeSet = sets.find((s) => s.id === activeSetId) ?? sets[0];

  const [picker, setPicker] = useState<
    | { kind: "skill" }
    | { kind: "support"; groupIndex: number; heading: string }
    | null
  >(null);
  const [catalogOpen, setCatalogOpen] = useState(false);

  const persistentCount = activeSet.groups
    .filter((g) => g.enabled)
    .flatMap((g) => g.gems)
    .filter((gem) => gem.enabled && isGemPersistent(gem.name)).length;

  function commitSets(nextSets: PobSkillSet[], nextActiveId = activeSetId) {
    onChange((current) => {
      const next: ImportedDotBuild = {
        ...current,
        skillSets: nextSets,
        activeSkillSet: nextActiveId
      };
      const summary = deriveBuildSkillsSummary(next);
      return {
        ...next,
        mainSkill: summary.mainSkill,
        skills: summary.skills
      };
    });
  }

  function updateActiveGroups(updater: (groups: SkillGroup[]) => SkillGroup[]) {
    const nextSets = sets.map((set) =>
      set.id === activeSet.id ? { ...set, groups: updater([...set.groups]) } : set
    );
    commitSets(nextSets);
  }

  function handleAddSkillGroup(gemName: string) {
    const isFirst = activeSet.groups.length === 0;
    updateActiveGroups((groups) => [
      ...groups,
      {
        label: gemName,
        enabled: true,
        mainActiveSkill: isFirst,
        weaponSet: "all",
        gems: [{ name: gemName, level: 1, quality: 0, enabled: true }]
      }
    ]);
    setPicker(null);
  }

  function handleAddSupport(groupIndex: number, gemName: string) {
    updateActiveGroups((groups) =>
      groups.map((group, idx) =>
        idx === groupIndex
          ? {
              ...group,
              gems: [...group.gems, { name: gemName, level: 1, quality: 0, enabled: true }]
            }
          : group
      )
    );
    setPicker(null);
  }

  function handleSetMainGroup(groupIndex: number) {
    updateActiveGroups((groups) =>
      groups.map((group, idx) => ({
        ...group,
        mainActiveSkill: idx === groupIndex
      }))
    );
  }

  function handleAddSkillSet() {
    const nextId = String(Date.now().toString(36));
    const nextSets: PobSkillSet[] = [
      ...sets,
      { id: nextId, title: `Conjunto ${sets.length + 1}`, groups: [] }
    ];
    commitSets(nextSets, nextId);
  }

  function handleRemoveSkillSet() {
    if (sets.length <= 1) return;
    const nextSets = sets.filter((s) => s.id !== activeSet.id);
    commitSets(nextSets, nextSets[0].id);
  }

  return (
    <div className="character-build-panel">
      <div className="build-skills-editor-bar">
        <div className="build-view-switch">
          <TuffSelect
            className="tuff-field-sm"
            aria-label="Conjunto de skills"
            value={activeSet.id}
            onChange={(e) => commitSets(sets, e.target.value)}
          >
            {sets.map((set) => (
              <option key={set.id} value={set.id}>
                {set.title} ({set.groups.length})
              </option>
            ))}
          </TuffSelect>
          <button type="button" className="btn build-btn-icon" onClick={handleAddSkillSet}>
            <PlusIcon size={13} />
            Conjunto
          </button>
          {sets.length > 1 && (
            <button type="button" className="btn build-btn-icon" onClick={handleRemoveSkillSet}>
              <TrashIcon size={13} />
              Remover
            </button>
          )}
        </div>

        <div className="build-view-switch">
          <StatusPill tone={persistentCount * 30 > spiritPool ? "negative" : "neutral"} size="sm">
            Espírito ~{persistentCount * 30} / {spiritPool}
          </StatusPill>
          <button type="button" className="btn build-btn-icon" onClick={() => setCatalogOpen(true)}>
            <SparklesIcon size={13} />
            Catálogo
          </button>
          <button type="button" className="btn primary build-btn-icon" onClick={() => setPicker({ kind: "skill" })}>
            <PlusIcon size={13} />
            Lapidar skill
          </button>
        </div>
      </div>

      {!activeSet.groups.length ? (
        <EmptyState
          compact
          title="Nenhuma skill adicionada"
          description="Use Lapidar skill para escolher sua habilidade principal e vincular gemas de suporte."
          action={{ label: "Lapidar skill", onClick: () => setPicker({ kind: "skill" }) }}
        />
      ) : (
        <div className="character-build-panel">
          {activeSet.groups.map((group, groupIndex) => {
            const primaryGem = group.gems.find((g) => !isGemSupport(g.name)) ?? group.gems[0];
            const isMain =
              Boolean(group.mainActiveSkill) ||
              (groupIndex === 0 && !activeSet.groups.some((g) => g.mainActiveSkill));
            return (
              <TuffInset
                key={`${activeSet.id}-${groupIndex}`}
                className={`build-skill-group-card${isMain ? " is-main" : ""}`}
              >
                <div className="build-skill-group-header">
                  <button
                    type="button"
                    className={`btn build-btn-icon${isMain ? " primary" : ""}`}
                    title="Marcar como skill principal da build"
                    onClick={() => handleSetMainGroup(groupIndex)}
                  >
                    <StarIcon filled={isMain} size={13} />
                    Principal
                  </button>
                  <strong style={{ marginRight: "auto" }}>
                    {primaryGem ? getGemDisplayTitle(primaryGem.name) : group.label || `Grupo ${groupIndex + 1}`}
                  </strong>
                  <TuffSelect
                    className="tuff-field-sm"
                    aria-label="Weapon Set do grupo"
                    value={group.weaponSet ?? "all"}
                    onChange={(e) => {
                      const weaponSet = e.target.value as "all" | "set1" | "set2";
                      updateActiveGroups((groups) =>
                        groups.map((g, i) => (i === groupIndex ? { ...g, weaponSet } : g))
                      );
                    }}
                  >
                    <option value="all">Set I + II</option>
                    <option value="set1">Set I</option>
                    <option value="set2">Set II</option>
                  </TuffSelect>
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      updateActiveGroups((groups) =>
                        groups.map((g, i) => (i === groupIndex ? { ...g, enabled: !g.enabled } : g))
                      )
                    }
                  >
                    {group.enabled ? "Ativa" : "Desativada"}
                  </button>
                  <button
                    type="button"
                    className="btn build-btn-icon"
                    onClick={() =>
                      setPicker({
                        kind: "support",
                        groupIndex,
                        heading: `Suporte para ${primaryGem ? getGemDisplayTitle(primaryGem.name) : group.label}`
                      })
                    }
                  >
                    <PlusIcon size={13} />
                    Suporte
                  </button>
                  <button
                    type="button"
                    className="btn build-btn-icon"
                    aria-label="Remover grupo de skill"
                    title="Remover grupo"
                    onClick={() =>
                      updateActiveGroups((groups) => groups.filter((_, i) => i !== groupIndex))
                    }
                  >
                    <TrashIcon size={13} />
                  </button>
                </div>

                {group.gems.map((gem, gemIndex) => {
                  const support = isGemSupport(gem.name);
                  const persistent = isGemPersistent(gem.name);
                  return (
                    <div
                      key={`${groupIndex}-${gemIndex}-${gem.name}`}
                      className="build-skill-gem-row"
                      style={{ opacity: group.enabled && gem.enabled ? 1 : 0.55 }}
                    >
                      <TuffCheckbox
                        label=""
                        aria-label={`Ativar ${gem.name}`}
                        checked={gem.enabled}
                        onChange={(e) => {
                          const enabled = e.target.checked;
                          updateActiveGroups((groups) =>
                            groups.map((g, i) =>
                              i === groupIndex
                                ? {
                                    ...g,
                                    gems: g.gems.map((item, j) => (j === gemIndex ? { ...item, enabled } : item))
                                  }
                                : g
                            )
                          );
                        }}
                      />
                      <span className="build-skill-gem-name">
                        <BuildGemIcon name={gem.name} />
                        <span>{getGemDisplayTitle(gem.name)}</span>
                        <StatusPill tone={support ? "neutral" : persistent ? "brand" : "positive"} size="sm">
                          {support ? "Suporte" : persistent ? "Espírito" : "Ativa"}
                        </StatusPill>
                      </span>
                      <TuffNumberField
                        compact
                        label="Nv"
                        min={1}
                        max={30}
                        value={gem.level ?? 1}
                        onChange={(e) => {
                          const level = Math.max(1, Math.min(30, Number(e.target.value) || 1));
                          updateActiveGroups((groups) =>
                            groups.map((g, i) =>
                              i === groupIndex
                                ? {
                                    ...g,
                                    gems: g.gems.map((item, j) => (j === gemIndex ? { ...item, level } : item))
                                  }
                                : g
                            )
                          );
                        }}
                      />
                      <TuffNumberField
                        compact
                        label="Q"
                        suffix="%"
                        min={0}
                        max={23}
                        value={gem.quality ?? 0}
                        onChange={(e) => {
                          const quality = Math.max(0, Math.min(23, Number(e.target.value) || 0));
                          updateActiveGroups((groups) =>
                            groups.map((g, i) =>
                              i === groupIndex
                                ? {
                                    ...g,
                                    gems: g.gems.map((item, j) => (j === gemIndex ? { ...item, quality } : item))
                                  }
                                : g
                            )
                          );
                        }}
                      />
                      <button
                        type="button"
                        className="stg-close-btn"
                        aria-label={`Remover ${gem.name}`}
                        title="Remover gema"
                        onClick={() =>
                          updateActiveGroups((groups) =>
                            groups
                              .map((g, i) =>
                                i === groupIndex
                                  ? { ...g, gems: g.gems.filter((_, j) => j !== gemIndex) }
                                  : g
                              )
                              .filter((g) => g.gems.length > 0)
                          )
                        }
                      >
                        <XIcon size={13} />
                      </button>
                    </div>
                  );
                })}
              </TuffInset>
            );
          })}
        </div>
      )}

      {picker && (
        <BuildSkills
          build={build}
          onClose={() => setPicker(null)}
          pickMode={{
            kind: picker.kind,
            heading: picker.kind === "support" ? picker.heading : "Escolha uma gema ativa ou de Espírito",
            onPick: (gemName) => {
              if (picker.kind === "skill") handleAddSkillGroup(gemName);
              else handleAddSupport(picker.groupIndex, gemName);
            }
          }}
        />
      )}

      {catalogOpen && <BuildSkills build={build} onClose={() => setCatalogOpen(false)} />}
    </div>
  );
}
