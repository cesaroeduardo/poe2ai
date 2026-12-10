import type { OverlayHudAnchor } from "./types";

export const HUD_ANCHORS = [
  "top-left", "top-center", "top-right",
  "bottom-left", "bottom-center", "bottom-right"
] as const satisfies readonly OverlayHudAnchor[];

export type HudAnchor = (typeof HUD_ANCHORS)[number];
export type HudPoint = { x: number; y: number };
type Area = HudPoint & { width: number; height: number };
export type HudTarget = { anchor: HudAnchor; point: HudPoint };

export function anchoredHudPoint(
  area: Area, size: { width: number; height: number }, anchor: HudAnchor
): HudPoint {
  const freeX = Math.max(0, area.width - size.width);
  const freeY = Math.max(0, area.height - size.height);
  const padX = Math.min(16, Math.floor(freeX / 2));
  const padY = Math.min(16, Math.floor(freeY / 2));
  return {
    x: area.x + (anchor.endsWith("left") ? padX : anchor.endsWith("right") ? freeX - padX : Math.round(freeX / 2)),
    y: area.y + (anchor.startsWith("top") ? padY : freeY - padY)
  };
}

/** Keep a window wholly reachable in the chosen monitor's work area. */
export function clampOverlayPoint(area: Area, size: { width: number; height: number }, point: HudPoint): HudPoint {
  return {
    x: area.x + Math.max(0, Math.min(Math.max(0, area.width - size.width), Math.round(point.x - area.x))),
    y: area.y + Math.max(0, Math.min(Math.max(0, area.height - size.height), Math.round(point.y - area.y)))
  };
}

export function containsOverlayPoint(area: Area, point: HudPoint): boolean {
  return point.x >= area.x && point.x < area.x + area.width && point.y >= area.y && point.y < area.y + area.height;
}

export function nearestHudTarget(
  point: HudPoint, targets: readonly HudTarget[], maxDistance = Infinity
): HudTarget | undefined {
  let best: HudTarget | undefined;
  let bestDistance = maxDistance ** 2;
  for (const target of targets) {
    const distance = (target.point.x - point.x) ** 2 + (target.point.y - point.y) ** 2;
    if (distance < bestDistance || (!best && distance === bestDistance)) {
      best = target;
      bestDistance = distance;
    }
  }
  return best;
}
