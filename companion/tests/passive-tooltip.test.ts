import { describe, expect, it } from "vitest";
import { PASSIVE_HOVER_DELAY_MS, placeNearNode } from "../shared/passive-tooltip";

const canvas = { width: 1000, height: 700 };
const px = (value: string) => Number.parseFloat(value);

describe("floating node card placement", () => {
  it("rests the card to the right of and below a node in the top-left", () => {
    const place = placeNearNode({ x: 200, y: 100, radius: 20 }, canvas, { width: 300 });
    expect(px(place.left)).toBeGreaterThan(220);
    expect(place.top).not.toBe("auto");
    expect(place.bottom).toBe("auto");
  });

  it("flips left near the right edge and hangs upwards in the lower half", () => {
    const place = placeNearNode({ x: 900, y: 600, radius: 20 }, canvas, { width: 300 });
    expect(px(place.left) + 300).toBeLessThanOrEqual(900 - 20);
    expect(place.top).toBe("auto");
    expect(px(place.bottom)).toBeGreaterThanOrEqual(10);
  });

  it("stays inside a narrow canvas", () => {
    const small = { width: 320, height: 240 };
    const node = { x: 160, y: 60, radius: 20 };
    const place = placeNearNode(node, small, { width: 300 });
    expect(px(place.left)).toBeGreaterThanOrEqual(10);
    expect(px(place.left) + 300).toBeLessThanOrEqual(small.width);
    expect(place.maxHeight).toBeGreaterThanOrEqual(120);
  });

  it("keeps an offscreen selected node's card inside a short, narrow canvas", () => {
    const small = { width: 240, height: 120 };
    const place = placeNearNode({ x: 680, y: -190, radius: 8 }, small, { width: 300 });
    expect(place.width).toBe(220);
    expect(px(place.left) + place.width).toBeLessThanOrEqual(small.width - 10);
    expect(px(place.top) + place.maxHeight).toBeLessThanOrEqual(small.height - 10);
  });

  it("waits about a second before opening", () => {
    expect(PASSIVE_HOVER_DELAY_MS).toBe(1000);
  });
});
