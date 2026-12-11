import React, { useId, useMemo, useState } from "react";
import { getBuildGearMatches, type BuildGearSlotMatch } from "../shared/build-gear-match";
import { getInventoryGhostBase } from "../shared/inventory-ghosts";
import { resolveItemIconUrl } from "../shared/item-icons";
import type { CompanionEquippedGear, CompanionSlot, ImportedDotBuild } from "../shared/types";
import { EmptyState } from "./EmptyState";
import { InventoryBoard, SLOT_LABELS, type InventorySet } from "./InventoryBoard";
import { StatusPill } from "./StatusPill";
import "./build-gear-match.css";

const ATTRIBUTE_GROUPS = [
  ["implicit", "Implícitos"], ["prefix", "Prefixos"], ["suffix", "Sufixos"],
  ["rune", "Runas"], ["enchant", "Encantamentos"], ["other", "Outros atributos"]
] as const;

const percentage = (match: Pick<BuildGearSlotMatch, "matched" | "total">) => Math.round(match.matched * 100 / match.total);
const tone = (match: BuildGearSlotMatch) => !match.matched ? "neutral" : match.matched === match.total ? "positive" : "warning";

const NO_GEAR: Partial<Record<CompanionSlot, CompanionEquippedGear>> = {};

export function BuildGearMatch({ build, gear, compare = true, onOpen, onEditSlot, onClearSlot }: {
  build: ImportedDotBuild;
  gear: Partial<Record<CompanionSlot, CompanionEquippedGear>>;
  /** Off: only the build's target items, without equipped gear or match percentages. */
  compare?: boolean;
  onOpen?: () => void;
  onEditSlot?: (slot: CompanionSlot) => void;
  onClearSlot?: (slot: CompanionSlot) => void;
}) {
  const slots = useMemo(() => getBuildGearMatches(build, compare ? gear : NO_GEAR), [build, gear, compare]);
  const { matched, different, missing, total } = slots.reduce((sum, match) => ({
    matched: sum.matched + match.matched,
    different: sum.different + match.different,
    missing: sum.missing + match.missing,
    total: sum.total + match.total
  }), { matched: 0, different: 0, missing: 0, total: 0 });

  if (!total && !onOpen && !onEditSlot) return (
    <div className="build-match-empty">
      <EmptyState compact title="Sem equipamento-alvo" description="Esta build não tem itens ou mods de referência pra comparar."/>
    </div>
  );

  const segments = [
    { label: "Em comum", count: matched, tone: "matched" },
    { label: "Não encontrados", count: different, tone: "different" },
    { label: "Em slots vazios", count: missing, tone: "missing" }
  ];
  const percent = total ? percentage({ matched, total }) + "%" : "N/D";
  let offset = 0;
  const donut = (
    <div className="build-match-donut">
      <svg viewBox="0 0 88 88" aria-hidden="true">
        {!total && <circle cx="44" cy="44" r="38" className="build-match-missing" />}
        {total > 0 && segments.map(segment => {
          const length = 100 * segment.count / total;
          const start = offset;
          offset += length;
          return length > 0 && <circle key={segment.tone} cx="44" cy="44" r="38" pathLength="100"
            className={"build-match-" + segment.tone} strokeDasharray={length + " 100"} strokeDashoffset={-start} />;
        })}
      </svg>
      <strong className="mono">{percent}</strong>
    </div>
  );

  if (!compare) return (
    <section className="build-match is-plain" aria-label="Equipamento da build">
      <BuildEquipmentBoard key={build.id ?? build.importedAt} build={build} slots={slots} gear={NO_GEAR} compare={false}
        onEditSlot={onEditSlot} onClearSlot={onClearSlot} />
    </section>
  );

  if (onOpen) return (
    <button type="button" className="build-match-trigger" onClick={onOpen} aria-haspopup="dialog"
      aria-label={"Detalhes da build: " + (total ? percent + " de match" : "sem equipamento-alvo")} title="Detalhes da build">
      {donut}
    </button>
  );

  return (
    <section className="build-match" aria-label="Equipamento recomendado da build">
      <div className="build-match-body">
        {donut}
        <div className="build-match-details">
          <div className="build-match-heading">Match de equipamento</div>
          <div className="build-match-scope">{total} {total === 1 ? "critério" : "critérios"} em {slots.length} {slots.length === 1 ? "slot" : "slots"}</div>
          <ul className="build-match-legend">
            {segments.map(segment => (
              <li key={segment.tone}>
                <i className={"build-match-" + segment.tone} aria-hidden="true"/>
                <span>{segment.label}</span>
                <strong className="mono">{segment.count}</strong>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <BuildEquipmentBoard
        key={build.id ?? build.importedAt}
        build={build}
        slots={slots}
        gear={gear}
        onEditSlot={onEditSlot}
        onClearSlot={onClearSlot}
      />
    </section>
  );
}

function BuildEquipmentBoard({ build, slots, gear, compare = true, onEditSlot, onClearSlot }: {
  build: ImportedDotBuild;
  slots: BuildGearSlotMatch[];
  gear: Partial<Record<CompanionSlot, CompanionEquippedGear>>;
  compare?: boolean;
  onEditSlot?: (slot: CompanionSlot) => void;
  onClearSlot?: (slot: CompanionSlot) => void;
}) {
  const first = slots[0]?.slot ?? "Weapon";
  const [selected, setSelected] = useState<CompanionSlot>(first);
  const [weaponSet, setWeaponSet] = useState<InventorySet>(first === "Weapon2" ? 2 : 1);
  const [offhandSet, setOffhandSet] = useState<InventorySet>(first === "Offhand2" ? 2 : 1);
  const panelId = useId();
  const bySlot = useMemo(() => new Map(slots.map(match => [match.slot, match])), [slots]);
  const detail = bySlot.get(selected);

  function renderSlot(slot: CompanionSlot, className = "") {
    const match = bySlot.get(slot);
    const recommendation = match?.target;
    const label = SLOT_LABELS[slot];
    const name = recommendation ? recommendation.name || recommendation.base || label : undefined;
    const icon = recommendation ? resolveItemIconUrl(recommendation) : null;
    const base = getInventoryGhostBase(slot, build.className, build.ascendancy);
    const ghost = !icon && base ? resolveItemIconUrl({ base }) : null;
    const tooltip = match ? label + ": " + name + (compare ? " · " + percentage(match) + "% de match" : "") : label + ": sem item recomendado";
    return <button type="button" className={"pd-slot " + className + (recommendation ? " filled" : " empty") + (selected === slot ? " selected" : "")}
      data-slot={slot} aria-pressed={selected === slot} aria-controls={panelId} aria-label={tooltip} title={tooltip}
      onClick={() => setSelected(slot)}>
      {icon ? <img className="pd-slot-art" src={icon} alt="" referrerPolicy="no-referrer" loading="lazy" />
        : ghost && <img className="pd-slot-ghost-art" src={ghost} alt="" referrerPolicy="no-referrer" loading="lazy" />}
      {match && compare && <span className="build-gear-slot-match mono" data-tone={tone(match)} aria-hidden="true">{percentage(match)}%</span>}
    </button>;
  }

  return <div className="build-gear-layout">
    <InventoryBoard renderSlot={renderSlot} weaponSet={weaponSet} offhandSet={offhandSet} label="Slots recomendados pela build"
      onSetChange={(hand, set, slot) => {
        if (hand === "weapon") setWeaponSet(set); else setOffhandSet(set);
        setSelected(slot);
      }} />
    <div className="build-gear-inspector tuff-inset" id={panelId} aria-label={"Detalhes: " + SLOT_LABELS[selected]}>
      <header className="build-gear-inspector-head">
        <span className="muted">{SLOT_LABELS[selected]}</span>
        {detail && compare && <StatusPill tone={tone(detail)} size="sm">{percentage(detail)}% de match</StatusPill>}
      </header>
      {detail ? <>
        <div className="build-gear-target">
          <strong>{detail.target.name || detail.target.base || "Item recomendado"}</strong>
          {detail.target.base && detail.target.base !== detail.target.name && <span className="muted">{detail.target.base}</span>}
        </div>
        {compare && <div className="build-gear-equipped"><span className="muted">Equipado</span>
          <strong>{detail.equipped ? detail.equipped.name || detail.equipped.base : "Slot vazio"}</strong></div>}
        {detail.attributes.length ? <div className="build-gear-attributes">
          <div className="build-gear-inspector-head">
            <strong>Atributos recomendados</strong>
            {compare && <span className="muted mono">{detail.matched}/{detail.total}</span>}
          </div>
          {ATTRIBUTE_GROUPS.map(([kind, label]) => {
            const attributes = detail.attributes.filter(attr => (attr.kind ?? "other") === kind);
            if (!attributes.length) return null;
            return <section className="build-gear-attribute-group" key={label} aria-label={label}>
              <h4>{label}</h4>
              <ul>{attributes.map((attribute, index) => <li key={index} data-matched={compare ? attribute.matched : undefined}>
                {compare && <span className="build-gear-attribute-icon" title={attribute.matched ? "Encontrado" : "Não encontrado"}>
                  <span aria-hidden="true">{attribute.matched ? "✓" : "–"}</span>
                  <span className="build-gear-sr-only">{attribute.matched ? "Encontrado: " : "Não encontrado: "}</span>
                </span>}
                <span>{attribute.text}</span>
              </li>)}</ul>
            </section>;
          })}
        </div> : <p className="build-gear-inspector-note muted">{compare ? "A build não definiu atributos para este slot. O match usa o nome do item." : "A build não definiu atributos para este slot."}</p>}
      </> : <div className="build-gear-target">
        <EmptyState compact quiet title="Nenhum item recomendado" description={compare ? "Este slot não entra no match." : undefined} />
        {gear[selected] && <div className="build-gear-equipped"><span className="muted">Equipado</span>
          <strong>{gear[selected]?.name || gear[selected]?.base}</strong></div>}
      </div>}
      {onEditSlot && (
        <div className="character-build-actions" style={{ marginTop: 10 }}>
          {detail && onClearSlot && (
            <button type="button" className="btn" onClick={() => onClearSlot(selected)}>
              Limpar slot
            </button>
          )}
          <button type="button" className="btn primary" onClick={() => onEditSlot(selected)}>
            {detail ? "Editar item alvo" : "Definir item alvo"}
          </button>
        </div>
      )}
    </div>
  </div>;
}
