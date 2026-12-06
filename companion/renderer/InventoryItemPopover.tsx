import React, { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { windowContentTop } from "./window-content-bounds";
import { groupInventoryMods } from "../shared/inventory-mods";
import type { CompanionEquippedGear, PriceCheckResponse } from "../shared/types";
import { KeyCombo } from "./KeyHint";
import { SurfaceNotice } from "./SurfaceNotice";
import { CurrencyAmount } from "./CurrencyIcon";
import { TuffInset } from "./Surface";

export function InventoryItemPopover({ anchor, item, slotLabel, tone, pasting, onClose, onPaste, onRemove }: {
  anchor: HTMLButtonElement;
  item: CompanionEquippedGear | null;
  slotLabel: string;
  tone: string;
  pasting: boolean;
  onClose: () => void;
  onPaste: () => void;
  onRemove: () => Promise<void>;
}) {
  const ref = useRef<HTMLElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [pricing, setPricing] = useState(false);
  const [price, setPrice] = useState<PriceCheckResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useLayoutEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    function place() {
      if (!panel) return;
      const rect = anchor.getBoundingClientRect();
      const viewport = document.documentElement;
      const contentTop = windowContentTop(document);
      if (!anchor.isConnected || rect.bottom <= contentTop || rect.top >= viewport.clientHeight) {
        panel.style.visibility = "hidden";
        return;
      }
      const gap = 8;
      const margin = 8;
      const availableLeft = rect.left - gap - margin;
      const availableRight = viewport.clientWidth - rect.right - gap - margin;
      const preferLeft = availableLeft >= 340 || availableLeft >= availableRight;
      const available = Math.max(0, preferLeft ? availableLeft : availableRight);
      panel.style.maxWidth = available >= 200 ? `${Math.min(360, available)}px` : `${viewport.clientWidth - margin * 2}px`;
      const { width, height } = panel.getBoundingClientRect();
      const x = preferLeft ? rect.left - gap - width : rect.right + gap;
      const y = rect.top + (rect.height - height) / 2;
      panel.style.left = Math.max(margin, Math.min(x, viewport.clientWidth - margin - width)) + "px";
      panel.style.top = Math.max(contentTop + margin, Math.min(y, viewport.clientHeight - margin - height)) + "px";
      panel.style.visibility = "visible";
    }
    place();
    closeButton.current?.focus({ preventScroll: true });
    const observer = new ResizeObserver(place);
    observer.observe(anchor);
    observer.observe(panel);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    function outside(event: PointerEvent) {
      const node = event.target;
      if (node instanceof Node && !anchor.contains(node) && !panel?.contains(node)) onClose();
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      onClose();
      anchor.focus({ preventScroll: true });
    }
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", escape);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", escape);
    };
  }, [anchor, onClose]);

  async function queryPrice() {
    if (!item || pricing) return;
    setPricing(true);
    setError(null);
    setPrice(null);
    try {
      const result = await window.luminarch.priceCheck({
        name: item.name || undefined,
        baseType: item.base || undefined,
        rarity: item.rarity,
        itemLevel: item.itemLevel,
        corrupted: item.corrupted
      });
      if (result.ok) setPrice(result);
      else setError(result.error ?? "Não foi possível consultar o Trade.");
    } catch {
      setError("Não foi possível consultar o Trade.");
    } finally {
      setPricing(false);
    }
  }

  const groups = item ? groupInventoryMods(item.modDetails) : [];
  const name = item?.name || item?.base || "Slot vazio";
  return createPortal(
    <section ref={ref} className="pd-item-popover" role="dialog" aria-label={item ? `Detalhes de ${name}` : `${slotLabel}: slot vazio`}>
      <header className="pd-popover-header">
        <div>
          <h3 className={tone}>{name}</h3>
          {item?.name && item.base && item.base !== item.name && <div className="pd-popover-base">{item.base}</div>}
          <div className="pd-popover-meta">
            {[slotLabel, item?.itemLevel ? `iLvl ${item.itemLevel}` : null, item?.corrupted ? "Corrompido" : null].filter(Boolean).join(" · ")}
          </div>
        </div>
        <button ref={closeButton} type="button" className="stg-close-btn" aria-label="Fechar detalhes"
          onClick={() => { onClose(); anchor.focus({ preventScroll: true }); }}>×</button>
      </header>
      {groups.length > 0 && (
        <TuffInset className="pd-popover-mods">
          {groups.map(group => (
            <section key={group.kind} className="pd-popover-mod-group" aria-label={group.label}>
              <h4>{group.label}</h4>
              <ul>
                {group.mods.map((mod, index) => (
                  <li key={index}>
                    <span>{mod.displayLines ? mod.displayLines.map((line, lineIndex) => (
                      <React.Fragment key={lineIndex}>
                        {lineIndex > 0 && <br />}
                        {line.map((part, partIndex) => (
                          <React.Fragment key={partIndex}>
                            {part.text}{part.range && <span className="pd-mod-range">({part.range.min}–{part.range.max})</span>}
                          </React.Fragment>
                        ))}
                      </React.Fragment>
                    )) : mod.text}</span>
                    {typeof mod.tier === "number" && mod.tier > 0 && (
                      <span className={`pd-mod-tier${mod.tier === 1 ? " pd-mod-tier-best" : ""}`}
                        title={mod.roll === undefined ? undefined : `Roll: ${Math.round(mod.roll * 100)}%`}>T{mod.tier}</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </TuffInset>
      )}
      {!item && <p className="pd-popover-meta">Copie um item do jogo e cole com <KeyCombo keys="Ctrl+V" size="xs" />.</p>}
      {error && <SurfaceNotice tone="error" live>{error}</SurfaceNotice>}
      {price && (
        <TuffInset className="pd-popover-price">
          {price.medianPrice
            ? <CurrencyAmount prefix="Mediana:" amount={price.medianPrice.amount} currency={price.medianPrice.currency} />
            : <span>Sem anúncios</span>}
          {price.minPrice && <CurrencyAmount prefix="Mín:" amount={price.minPrice.amount} currency={price.minPrice.currency} />}
          <span className="muted">{price.totalListings ?? 0} anúncio(s){price.league && ` · ${price.league}`}</span>
          {price.note && <span className="muted">{price.note}</span>}
          {price.tradeUrl && <button type="button" className="btn" onClick={() => void window.luminarch.openExternalUrl(price.tradeUrl!)}>Abrir no Trade</button>}
        </TuffInset>
      )}
      <footer className="pd-popover-actions">
        <button type="button" className="btn primary" disabled={pasting} onClick={onPaste}>
          {pasting ? "Colando…" : item ? "Substituir" : "Colar item"}
        </button>
        {item && <>
          <button type="button" className="btn" disabled={pricing} onClick={() => void queryPrice()}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
              <circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" />
            </svg>
            <span>{pricing ? "Consultando…" : "Price check"}</span>
          </button>
          <button type="button" className="btn danger" onClick={() => void onRemove()}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
              <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7" />
            </svg>
            <span>Remover</span>
          </button>
        </>}
      </footer>
    </section>,
    document.body
  );
}
