import React, { useEffect, useState } from "react";
import { resolveItemIconUrl } from "../shared/item-icons";
import { CurrencyAmount } from "./CurrencyIcon";
import type {
  CompanionCopiedItem,
  CompanionEquippedGear,
  CompanionSlot,
  PriceCheckResponse
} from "../shared/types";

type InventoryPaperdollProps = {
  equippedGear: Partial<Record<CompanionSlot, CompanionEquippedGear>>;
  hasActiveCharacter: boolean;
  gggAuthenticated: boolean;
  lastItem: CompanionCopiedItem | null;
  onPasteToSlot: (slot: CompanionSlot, rawText?: string) => Promise<void>;
  onRemoveFromSlot: (slot: CompanionSlot) => Promise<void>;
  onCreateCharacter: () => void;
};

const SLOT_LABELS: Record<CompanionSlot, string> = {
  Weapon: "Arma I",
  Weapon2: "Arma II",
  Offhand: "Secundária I",
  Offhand2: "Secundária II",
  Helm: "Elmo",
  BodyArmour: "Armadura",
  Amulet: "Amuleto",
  Ring: "Anel Esq.",
  Ring2: "Anel Dir.",
  Gloves: "Luvas",
  Belt: "Cinto",
  Boots: "Botas",
  Flask: "Frasco Vida",
  Flask2: "Frasco Mana",
  Charm: "Charm 1",
  Charm2: "Charm 2",
  Charm3: "Charm 3"
};

function rarityClass(rarity: string | undefined): string {
  const r = (rarity ?? "").toLowerCase();
  if (r.includes("unique")) return "rarity-unique";
  if (r.includes("rare")) return "rarity-rare";
  if (r.includes("magic")) return "rarity-magic";
  return "rarity-normal";
}

const SLOT_PLACEHOLDER_BASE: Record<CompanionSlot, string> = {
  Weapon: "Dualstring Bow",
  Weapon2: "Dualstring Bow",
  Offhand: "Blazon Crest Shield",
  Offhand2: "Blazon Crest Shield",
  Helm: "Closed Helm",
  BodyArmour: "Golden Plate",
  Amulet: "Stellar Amulet",
  Ring: "Gold Ring",
  Ring2: "Gold Ring",
  Gloves: "Layered Gauntlets",
  Belt: "Wide Belt",
  Boots: "Laced Boots",
  Flask: "Ultimate Life Flask",
  Flask2: "Ultimate Mana Flask",
  Charm: "Antidote Charm",
  Charm2: "Antidote Charm",
  Charm3: "Antidote Charm"
};

function SlotGhostArt({ slot }: { slot: CompanionSlot }) {
  const ghostUrl = resolveItemIconUrl({ base: SLOT_PLACEHOLDER_BASE[slot] });
  if (!ghostUrl) return null;
  return (
    <img
      src={ghostUrl}
      alt=""
      aria-hidden="true"
      className="pd-slot-ghost-art"
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  );
}

export function InventoryPaperdoll({
  equippedGear,
  hasActiveCharacter,
  gggAuthenticated,
  lastItem,
  onPasteToSlot,
  onRemoveFromSlot,
  onCreateCharacter
}: InventoryPaperdollProps) {
  const [selectedSlot, setSelectedSlot] = useState<CompanionSlot>("Weapon");
  const [weaponSet, setWeaponSet] = useState<1 | 2>(1);
  const [offhandSet, setOffhandSet] = useState<1 | 2>(1);
  const [pasting, setPasting] = useState(false);
  const [pricing, setPricing] = useState(false);
  const [priceRes, setPriceRes] = useState<PriceCheckResponse | null>(null);
  const [priceErr, setPriceErr] = useState<string | null>(null);

  const activeWeaponSlot: CompanionSlot = weaponSet === 1 ? "Weapon" : "Weapon2";
  const activeOffhandSlot: CompanionSlot = offhandSet === 1 ? "Offhand" : "Offhand2";

  const equippedCount = Object.keys(equippedGear).length;
  const selectedItem = equippedGear[selectedSlot] ?? null;

  useEffect(() => {
    setPriceRes(null);
    setPriceErr(null);
  }, [selectedSlot, selectedItem?.id]);

  async function runSlotPriceCheck() {
    if (!selectedItem) return;
    setPricing(true);
    setPriceErr(null);
    const res = await window.luminarch.priceCheck({
      name: selectedItem.name || undefined,
      baseType: selectedItem.base || undefined,
      rarity: selectedItem.rarity,
      itemLevel: selectedItem.itemLevel,
      corrupted: selectedItem.corrupted
    });
    setPricing(false);
    if (!res.ok) {
      setPriceErr(res.error ?? "Não foi possível consultar o Trade.");
      return;
    }
    setPriceRes(res);
  }

  useEffect(() => {
    function handleWindowPaste(event: ClipboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      if (!hasActiveCharacter) return;
      const pastedText = event.clipboardData?.getData("text/plain");
      if (!pastedText?.trim()) return;
      event.preventDefault();
      setPasting(true);
      void onPasteToSlot(selectedSlot, pastedText).finally(() => setPasting(false));
    }

    window.addEventListener("paste", handleWindowPaste);
    return () => window.removeEventListener("paste", handleWindowPaste);
  }, [hasActiveCharacter, onPasteToSlot, selectedSlot]);

  async function triggerPaste(slot: CompanionSlot) {
    setSelectedSlot(slot);
    setPasting(true);
    try {
      await onPasteToSlot(slot);
    } finally {
      setPasting(false);
    }
  }

  function renderSlot(slot: CompanionSlot, extraClass: string) {
    const item = equippedGear[slot];
    const isSelected = selectedSlot === slot;
    const iconUrl = item ? resolveItemIconUrl(item) : null;
    return (
      <button
        type="button"
        className={`pd-slot ${extraClass} ${item ? `filled ${rarityClass(item.rarity)}` : "empty"} ${
          isSelected ? "selected" : ""
        }`}
        onClick={() => setSelectedSlot(slot)}
        onDoubleClick={() => {
          if (hasActiveCharacter) void triggerPaste(slot);
        }}
        title={
          item
            ? `${item.name}${item.base && item.base !== item.name ? ` (${item.base})` : ""} — clique para ver ou Ctrl+V para substituir`
            : `${SLOT_LABELS[slot]} — clique e aperte Ctrl+V (ou duplo clique) para colar item`
        }
      >
        {item ? (
          <>
            {iconUrl ? (
              <img
                src={iconUrl}
                alt={item.name || item.base}
                className="pd-slot-art"
                loading="lazy"
                referrerPolicy="no-referrer"
              />
            ) : (
              <SlotGhostArt slot={slot} />
            )}
            <span className="pd-slot-name">{item.name || item.base}</span>
            <span className="pd-slot-meta">
              {item.itemLevel ? `iLvl ${item.itemLevel}` : item.rarity}
              {item.corrupted ? " · Cor." : ""}
            </span>
          </>
        ) : (
          <>
            <SlotGhostArt slot={slot} />
            <span className="pd-slot-empty-label">{SLOT_LABELS[slot]}</span>
          </>
        )}
      </button>
    );
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">Inventário</h2>
        <div className="row" style={{ gap: 6 }}>
          <span className="badge">{equippedCount}/17</span>
          <span className={`badge ${gggAuthenticated ? "ok" : "warn"}`}>
            {gggAuthenticated ? "GGG + Manual" : "Modo manual"}
          </span>
        </div>
      </div>

      {!hasActiveCharacter ? (
        <div className="alert info" style={{ marginTop: 0 }}>
          <div className="row space-between">
            <span>Crie um personagem ativo para montar seu inventário e enviar os itens ao MCP.</span>
            <button type="button" className="btn primary" onClick={onCreateCharacter}>
              + Novo personagem
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="muted" style={{ margin: "0 0 10px", fontSize: 12 }}>
            Dê <span className="mono">Ctrl+Alt+C</span> em um item no PoE2, clique no slot abaixo e aperte{" "}
            <span className="mono">Ctrl+V</span> (ou duplo clique no slot).
          </p>

          {lastItem && (
            <div className="pd-clip-banner">
              <span className="muted">No clipboard:</span>{" "}
              <strong className={rarityClass(lastItem.rarity)}>{lastItem.name || lastItem.base}</strong>
              <button
                type="button"
                className="btn"
                style={{ marginLeft: "auto", padding: "4px 10px", fontSize: 11.5 }}
                disabled={pasting}
                onClick={() => void triggerPaste(selectedSlot)}
              >
                Colar em {SLOT_LABELS[selectedSlot]}
              </button>
            </div>
          )}

          {/* PAPERDOLL GRID (PoE2 layout) */}
          <div className="pd-board">
            {/* Weapon I / II */}
            <div className="pd-weapon-col">
              <div className="pd-set-tabs">
                <button
                  type="button"
                  className={`pd-set-tab ${weaponSet === 1 ? "active" : ""}`}
                  onClick={() => {
                    setWeaponSet(1);
                    setSelectedSlot("Weapon");
                  }}
                >
                  I
                </button>
                <button
                  type="button"
                  className={`pd-set-tab ${weaponSet === 2 ? "active" : ""}`}
                  onClick={() => {
                    setWeaponSet(2);
                    setSelectedSlot("Weapon2");
                  }}
                >
                  II
                </button>
              </div>
              {renderSlot(activeWeaponSlot, "pd-tall")}
            </div>

            {/* Left-mid: Ring + Gloves */}
            <div className="pd-side-col">
              <div className="pd-spacer" />
              {renderSlot("Ring", "pd-small")}
              {renderSlot("Gloves", "pd-med")}
            </div>

            {/* Center: Helm + BodyArmour + Belt */}
            <div className="pd-center-col">
              {renderSlot("Helm", "pd-med")}
              {renderSlot("BodyArmour", "pd-chest")}
              {renderSlot("Belt", "pd-belt")}
            </div>

            {/* Right-mid: Amulet + Ring2 + Boots */}
            <div className="pd-side-col">
              {renderSlot("Amulet", "pd-small")}
              {renderSlot("Ring2", "pd-small")}
              {renderSlot("Boots", "pd-med")}
            </div>

            {/* Offhand I / II */}
            <div className="pd-weapon-col">
              <div className="pd-set-tabs">
                <button
                  type="button"
                  className={`pd-set-tab ${offhandSet === 1 ? "active" : ""}`}
                  onClick={() => {
                    setOffhandSet(1);
                    setSelectedSlot("Offhand");
                  }}
                >
                  I
                </button>
                <button
                  type="button"
                  className={`pd-set-tab ${offhandSet === 2 ? "active" : ""}`}
                  onClick={() => {
                    setOffhandSet(2);
                    setSelectedSlot("Offhand2");
                  }}
                >
                  II
                </button>
              </div>
              {renderSlot(activeOffhandSlot, "pd-tall")}
            </div>
          </div>

          {/* Bottom row: Life Flask | 3 Charms | Mana Flask (matches PoE2 inventory) */}
          <div className="pd-bottom-row">
            {renderSlot("Flask", "pd-flask")}
            <div className="pd-charms-group">
              {renderSlot("Charm", "pd-charm")}
              {renderSlot("Charm2", "pd-charm")}
              {renderSlot("Charm3", "pd-charm")}
            </div>
            {renderSlot("Flask2", "pd-flask")}
          </div>

          {/* Selected Slot Inspector */}
          <div className="pd-inspector">
            <div className="row space-between">
              <div className="row" style={{ gap: 10 }}>
                {selectedItem && resolveItemIconUrl(selectedItem) && (
                  <img
                    src={resolveItemIconUrl(selectedItem)!}
                    alt={selectedItem.name}
                    className="pd-inspector-art"
                    referrerPolicy="no-referrer"
                  />
                )}
                <div>
                  <div className="status-label">Slot selecionado · {SLOT_LABELS[selectedSlot]}</div>
                  {selectedItem ? (
                    <div style={{ marginTop: 4 }}>
                      <strong className={rarityClass(selectedItem.rarity)}>{selectedItem.name}</strong>
                      {selectedItem.base && selectedItem.base !== selectedItem.name && (
                        <span className="muted"> · {selectedItem.base}</span>
                      )}
                      <div className="muted" style={{ fontSize: 11.5 }}>
                        {selectedItem.rarity}
                        {selectedItem.itemLevel ? ` · iLvl ${selectedItem.itemLevel}` : ""}
                        {selectedItem.corrupted ? " · Corrupted" : ""}
                      </div>
                    </div>
                  ) : (
                    <p className="muted" style={{ margin: "4px 0 0", fontSize: 12 }}>
                      Slot vazio. Copie o item no jogo (<span className="mono">Ctrl+Alt+C</span>) e clique em Colar ou
                      aperte <span className="mono">Ctrl+V</span>.
                    </p>
                  )}
                </div>
              </div>

              <div className="row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={pasting}
                  onClick={() => void triggerPaste(selectedSlot)}
                >
                  {pasting ? "Colando..." : selectedItem ? "Substituir (Ctrl+V)" : "Colar item (Ctrl+V)"}
                </button>
                {selectedItem && (
                  <button
                    type="button"
                    className="btn"
                    disabled={pricing}
                    onClick={() => void runSlotPriceCheck()}
                  >
                    {pricing ? "Consultando..." : "Price check"}
                  </button>
                )}
                {selectedItem && (
                  <button
                    type="button"
                    className="btn danger"
                    onClick={() => void onRemoveFromSlot(selectedSlot)}
                  >
                    Remover
                  </button>
                )}
              </div>
            </div>

            {priceErr && (
              <div className="alert err" style={{ marginTop: 8 }}>
                {priceErr}
              </div>
            )}

            {priceRes && (
              <div className="status-row" style={{ marginTop: 10 }}>
                <div className="row space-between">
                  <div className="row" style={{ gap: 6 }}>
                    {priceRes.medianPrice ? (
                      <span className="badge ok">
                        <CurrencyAmount
                          prefix="Mediana:"
                          amount={priceRes.medianPrice.amount}
                          currency={priceRes.medianPrice.currency}
                        />
                      </span>
                    ) : (
                      <span className="badge warn">Sem anúncios</span>
                    )}
                    {priceRes.minPrice && (
                      <span className="badge">
                        <CurrencyAmount
                          prefix="Mín:"
                          amount={priceRes.minPrice.amount}
                          currency={priceRes.minPrice.currency}
                        />
                      </span>
                    )}
                    <span className="muted" style={{ fontSize: 11.5 }}>
                      {priceRes.totalListings ?? 0} anúncio(s) · {priceRes.league}
                    </span>
                  </div>
                  {priceRes.tradeUrl && (
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: "4px 10px", fontSize: 11.5 }}
                      onClick={() => void window.luminarch.openExternalUrl(priceRes.tradeUrl!)}
                    >
                      Abrir no Trade
                    </button>
                  )}
                </div>
                {priceRes.note && (
                  <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
                    {priceRes.note}
                  </div>
                )}
              </div>
            )}

            {selectedItem && selectedItem.modDetails.length > 0 && (
              <ul className="mod-list" style={{ marginTop: 10 }}>
                {selectedItem.modDetails.map((mod, idx) => (
                  <li className="mod-item" key={`${mod.kind}-${idx}`}>
                    <span>{mod.text}</span>
                    <span className="mod-meta">
                      {mod.tier !== undefined ? `T${mod.tier}` : mod.kind}
                      {mod.roll !== undefined ? ` · ${Math.round(mod.roll * 100)}%` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
