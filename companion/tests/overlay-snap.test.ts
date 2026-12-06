import { describe, expect, it } from "vitest";
import { anchoredHudPoint, HUD_ANCHORS, nearestHudTarget } from "../shared/overlay-snap";

describe("HUD snap points", () => {
  const area = { x: -1600, y: 40, width: 1600, height: 860 };
  const size = { width: 460, height: 138 };
  const targets = HUD_ANCHORS.map((anchor) => ({ anchor, point: anchoredHudPoint(area, size, anchor) }));

  it("snaps to the closest of the six positions on the current monitor", () => {
    expect(nearestHudTarget({ x: -475, y: 720 }, targets, 56)).toEqual({
      anchor: "bottom-right", point: { x: -476, y: 746 }
    });
    expect(nearestHudTarget({ x: -1040, y: 74 }, targets, 56)?.anchor).toBe("top-center");
  });

  it("keeps the native HUD free when dropped away from a snap point", () => {
    expect(nearestHudTarget({ x: -1100, y: 450 }, targets, 56)).toBeUndefined();
  });

  it("lets the preview choose a destination even between dots", () => {
    expect(nearestHudTarget({ x: -1000, y: 600 }, targets)?.anchor).toBe("bottom-center");
  });
});
