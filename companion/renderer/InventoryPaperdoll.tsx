import React, { useCallback, useEffect, useState } from "react";
import { SurfaceNotice } from "./SurfaceNotice";
import { resolveItemIconUrl } from "../shared/item-icons";
import { getInventoryGhostBase } from "../shared/inventory-ghosts";
import { KeyCombo } from "./KeyHint";
import { TuffPanel, TuffShell, TuffShellHeader } from "./Surface";
import { InventoryItemPopover } from "./InventoryItemPopover";
import { InventoryItemTooltip } from "./InventoryItemTooltip";
import { InventoryBoard, SLOT_LABELS } from "./InventoryBoard";
import type {
  CompanionCopiedItem,
  CompanionEquippedGear,
  CompanionSlot
} from "../shared/types";

type ItemPreview = { slot: CompanionSlot; anchor: HTMLButtonElement };

type InventoryPaperdollProps = {
  equippedGear: Partial<Record<CompanionSlot, CompanionEquippedGear>>;
  hasActiveCharacter: boolean;
  characterClass?: string | null;
  characterAscendancy?: string | null;
  gggAuthenticated: boolean;
  lastItem: CompanionCopiedItem | null;
  onPasteToSlot: (slot: CompanionSlot, rawText?: string) => Promise<void>;
  onRemoveFromSlot: (slot: CompanionSlot) => Promise<void>;
  onCreateCharacter: () => void;
};

function rarityClass(rarity: string | undefined): string {
  const r = (rarity ?? "").toLowerCase();
  if (r.includes("unique")) return "rarity-unique";
  if (r.includes("rare")) return "rarity-rare";
  if (r.includes("magic")) return "rarity-magic";
  return "rarity-normal";
}

function SlotGhostArt({ base }: { base: string | null }) {
  const ghostUrl = base ? resolveItemIconUrl({ base }) : null;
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
  characterClass,
  characterAscendancy,
  gggAuthenticated,
  lastItem,
  onPasteToSlot,
  onRemoveFromSlot,
  onCreateCharacter
}: InventoryPaperdollProps) {
  const [hoveredItem, setHoveredItem] = useState<ItemPreview | null>(null);
  const [focusedItem, setFocusedItem] = useState<ItemPreview | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<CompanionSlot>("Weapon");
  const [weaponSet, setWeaponSet] = useState<1 | 2>(1);
  const [offhandSet, setOffhandSet] = useState<1 | 2>(1);
  const [pasting, setPasting] = useState(false);
  const [details, setDetails] = useState<ItemPreview | null>(null);
  const closeDetails = useCallback(() => setDetails(null), []);

  const equippedCount = Object.keys(equippedGear).length;
  const detailItem = details ? equippedGear[details.slot] ?? null : null;
  const preview = hoveredItem ?? focusedItem;
  const previewItem = preview ? equippedGear[preview.slot] : null;

  useEffect(() => {
    if (!preview) return;
    function dismissPreview(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setHoveredItem(null);
      setFocusedItem(null);
    }
    window.addEventListener("keydown", dismissPreview);
    return () => window.removeEventListener("keydown", dismissPreview);
  }, [preview]);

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

  function renderSlot(slot: CompanionSlot, extraClass = "") {
    const item = equippedGear[slot];
    const isSelected = selectedSlot === slot;
    const iconUrl = item ? resolveItemIconUrl(item) : null;
    return (
      <button
        type="button"
        className={`pd-slot ${extraClass} ${item ? `filled ${rarityClass(item.rarity)}` : "empty"} ${
          isSelected ? "selected" : ""
        }`}
        data-slot={slot}
        aria-label={item ? `${SLOT_LABELS[slot]}: ${item.name || item.base}` : SLOT_LABELS[slot]}
        aria-pressed={isSelected}
        aria-haspopup="dialog"
        aria-expanded={details?.slot === slot}
        onPointerEnter={event => {
          if (item && event.pointerType !== "touch") setHoveredItem({ slot, anchor: event.currentTarget });
        }}
        onPointerLeave={() => setHoveredItem(current => current?.slot === slot ? null : current)}
        onFocus={event => {
          if (item && event.currentTarget.matches(":focus-visible")) setFocusedItem({ slot, anchor: event.currentTarget });
        }}
        onBlur={() => setFocusedItem(current => current?.slot === slot ? null : current)}
        onClick={event => {
          const anchor = event.currentTarget;
          setSelectedSlot(slot);
          setDetails(current => current?.anchor === anchor ? null : { slot, anchor });
        }}
        onDoubleClick={() => {
          if (hasActiveCharacter) void triggerPaste(slot);
        }}
      >
        {item ? (
          <>
            {iconUrl ? (
              <img
                src={iconUrl}
                alt=""
                className="pd-slot-art"
                loading="lazy"
                referrerPolicy="no-referrer"
              />
            ) : (
              <SlotGhostArt base={getInventoryGhostBase(slot)} />
            )}
          </>
        ) : (
          <SlotGhostArt base={getInventoryGhostBase(slot, characterClass, characterAscendancy)} />
        )}
      </button>
    );
  }

  return (
    <TuffShell>
      <TuffShellHeader
        icon={
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="14" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
          </svg>
        }
        title="Inventário"
        titleAddon={
          <span className="info-tip-wrap" tabIndex={0} aria-label="Como colar itens no inventário">
            <span className="info-tip-btn" aria-hidden="true">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
            </span>
            <span className="info-tip-pop" role="tooltip">
              Dê <KeyCombo keys="Ctrl+Alt+C" size="xs" /> em um item no PoE2, clique no slot abaixo e aperte{" "}
              <KeyCombo keys="Ctrl+V" size="xs" /> (ou duplo clique no slot).
            </span>
          </span>
        }
        subtitle="Equipamento sincronizado com o MCP"
        aside={
          <>
            <span className="badge">{equippedCount}/17</span>
            <span className={`badge ${gggAuthenticated ? "ok" : "warn"}`}>
              {gggAuthenticated ? "GGG + Manual" : "Modo manual"}
            </span>
          </>
        }
      />
      <TuffPanel>

      {!hasActiveCharacter ? (
        <SurfaceNotice>
          <div className="row space-between">
            <span>Crie um personagem ativo para montar seu inventário e enviar os itens ao MCP.</span>
            <button type="button" className="btn primary" onClick={onCreateCharacter}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <span>Novo personagem</span>
            </button>
          </div>
        </SurfaceNotice>
      ) : (
        <>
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
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
                  <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                </svg>
                <span>Colar em {SLOT_LABELS[selectedSlot]}</span>
              </button>
            </div>
          )}

          <InventoryBoard renderSlot={renderSlot} weaponSet={weaponSet} offhandSet={offhandSet}
            onSetChange={(hand, set, slot) => {
              closeDetails();
              if (hand === "weapon") setWeaponSet(set); else setOffhandSet(set);
              setSelectedSlot(slot);
            }} />

          {!details && preview && previewItem && preview.anchor.isConnected && (
            <InventoryItemTooltip anchor={preview.anchor} item={previewItem} tone={rarityClass(previewItem.rarity)} />
          )}

          {details && details.anchor.isConnected && (
            <InventoryItemPopover key={`${details.slot}:${detailItem?.id ?? ""}:${detailItem?.updatedAt ?? ""}`}
              anchor={details.anchor} item={detailItem} slotLabel={SLOT_LABELS[details.slot]}
              tone={detailItem ? rarityClass(detailItem.rarity) : ""} pasting={pasting}
              onClose={closeDetails} onPaste={() => void triggerPaste(details.slot)}
              onRemove={() => onRemoveFromSlot(details.slot)} />
          )}
        </>
      )}
      </TuffPanel>
    </TuffShell>
  );
}
