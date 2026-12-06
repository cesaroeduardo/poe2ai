import React, { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { windowContentTop } from "./window-content-bounds";
import type { CompanionEquippedGear } from "../shared/types";

export function InventoryItemTooltip({ anchor, item, tone }: {
  anchor: HTMLButtonElement;
  item: CompanionEquippedGear;
  tone: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const tip = ref.current;
    if (!tip) return;
    function place() {
      if (!tip) return;
      const margin = 8;
      const gap = 8;
      const rect = anchor.getBoundingClientRect();
      const viewport = document.documentElement;
      const contentTop = windowContentTop(document);
      if (!anchor.isConnected || rect.bottom <= contentTop || rect.top >= viewport.clientHeight) {
        tip.style.visibility = "hidden";
        return;
      }
      const { width, height } = tip.getBoundingClientRect();
      const clamp = (value: number, limit: number) => Math.max(margin, Math.min(value, limit - margin));
      const fitsLeft = rect.left - gap - width >= margin;
      const fitsRight = rect.right + gap + width <= viewport.clientWidth - margin;
      const side = fitsLeft || fitsRight;
      const x = fitsLeft ? rect.left - gap - width : fitsRight ? rect.right + gap : rect.left + (rect.width - width) / 2;
      const y = side
        ? rect.top + (rect.height - height) / 2
        : rect.top - gap - height >= contentTop + margin ? rect.top - gap - height : rect.bottom + gap;
      tip.style.left = clamp(x, viewport.clientWidth - width) + "px";
      tip.style.top = Math.max(contentTop + margin, clamp(y, viewport.clientHeight - height)) + "px";
      tip.style.visibility = "visible";
    }
    place();
    const observer = new ResizeObserver(place);
    observer.observe(anchor);
    observer.observe(tip);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [anchor]);

  return createPortal(
    <div ref={ref} className="pd-item-tooltip" aria-hidden="true">
      <strong className={tone}>{item.name || item.base}</strong>
      {item.name && item.base && item.base !== item.name && <span>{item.base}</span>}
    </div>,
    document.body
  );
}
