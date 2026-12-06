import React from "react";
import type { CompanionSlot } from "../shared/types";

export const SLOT_LABELS: Record<CompanionSlot, string> = {
  Weapon: "Arma I", Weapon2: "Arma II", Offhand: "Secundária I", Offhand2: "Secundária II",
  Helm: "Elmo", BodyArmour: "Armadura", Amulet: "Amuleto", Ring: "Anel Esq.", Ring2: "Anel Dir.",
  Gloves: "Luvas", Belt: "Cinto", Boots: "Botas", Flask: "Frasco Vida", Flask2: "Frasco Mana",
  Charm: "Charm 1", Charm2: "Charm 2", Charm3: "Charm 3"
};

export type InventorySet = 1 | 2;

type Props = {
  renderSlot: (slot: CompanionSlot, className?: string) => React.ReactNode;
  weaponSet: InventorySet;
  offhandSet: InventorySet;
  onSetChange: (hand: "weapon" | "offhand", set: InventorySet, slot: CompanionSlot) => void;
  label?: string;
};

const handSlots = { weapon: { 1: "Weapon", 2: "Weapon2" }, offhand: { 1: "Offhand", 2: "Offhand2" } } as const;

export function InventoryBoard({ renderSlot, weaponSet, offhandSet, onSetChange, label = "Slots de equipamento" }: Props) {
  function renderHand(hand: "weapon" | "offhand", currentSet: InventorySet) {
    const handLabel = hand === "weapon" ? "Arma" : "Secundária";
    return (
      <div className={"pd-hand pd-position pd-" + hand}>
        <div className="pd-set-tabs" role="group" aria-label={"Conjuntos: " + handLabel}>
          {([1, 2] as const).map(set => {
            const roman = set === 1 ? "I" : "II";
            return (
              <button key={set} type="button" className={"pd-set-tab" + (currentSet === set ? " active" : "")}
                aria-label={handLabel + ": conjunto " + roman} aria-pressed={currentSet === set}
                onClick={() => onSetChange(hand, set, handSlots[hand][set])}>{roman}</button>
            );
          })}
        </div>
        {renderSlot(handSlots[hand][currentSet], "pd-hand-slot")}
      </div>
    );
  }
  return <div className="pd-board" role="group" aria-label={label}>
    {renderHand("weapon", weaponSet)}
    {renderSlot("Helm", "pd-position pd-helm")}
    {renderHand("offhand", offhandSet)}
    {renderSlot("BodyArmour", "pd-position pd-armour")}
    {renderSlot("Amulet", "pd-position pd-amulet")}
    {renderSlot("Ring", "pd-position pd-ring-left")}
    {renderSlot("Ring2", "pd-position pd-ring-right")}
    {renderSlot("Gloves", "pd-position pd-gloves")}
    {renderSlot("Boots", "pd-position pd-boots")}
    {renderSlot("Belt", "pd-position pd-belt")}
    {renderSlot("Flask", "pd-position pd-flask-life")}
    <div className="pd-position pd-charms-group" role="group" aria-label="Charms">
      {renderSlot("Charm")}
      {renderSlot("Charm2")}
      {renderSlot("Charm3")}
    </div>
    {renderSlot("Flask2", "pd-position pd-flask-mana")}
  </div>;
}
