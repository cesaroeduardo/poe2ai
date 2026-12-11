import { describe, expect, it } from "vitest";
import {
  buildCampaignTreeBonuses,
  CAMPAIGN_NODE_RADIUS,
  CAMPAIGN_SOCKET_ANGLES,
  CAMPAIGN_SOCKET_CLEARANCE,
  campaignAscendancyRadius,
  campaignClusterSizes,
  CAMPAIGN_EXCLUDED_ENTRIES,
  CAMPAIGN_RING_FACTOR,
  CAMPAIGN_TREE_BONUSES,
  campaignSelectionDiff,
  campaignSelectionPoints,
  campaignSelectionStats,
  chooseCampaignOption,
  findCampaignBonus,
  layoutCampaignBonuses,
  sanitizeCampaignSelection,
  toggleCampaignBonus
} from "../shared/campaign-bonuses-layout";
import { aggregatePassiveStats, extractTreeAttributes } from "../shared/passive-tree-edit";
import { parseDotBuildText, exportBuildToJson, createEmptyBuild } from "../shared/dotbuild";

const lesson = CAMPAIGN_TREE_BONUSES.find(b => b.title === "Bônus de defesa à escolha")!;

describe("provisional campaign bonuses", () => {
  it("uses only guide data and leaves items and benches off the ring", () => {
    expect(CAMPAIGN_TREE_BONUSES.length).toBeGreaterThan(0);
    expect(new Set(CAMPAIGN_TREE_BONUSES.map(b => b.act))).toEqual(new Set([1, 2, 3, 4]));
    expect(CAMPAIGN_EXCLUDED_ENTRIES.every(e => e.cat === "other")).toBe(true);
    expect(lesson.options.map(o => o.label)).toEqual(["Kaom's Lesson", "Rakiata's Lesson"]);
    expect(lesson.options[0].stats).toEqual(["30% increased Global Armour, Evasion and Energy Shield"]);
  });

  it("splits multi-pick rewards into one node per pick", () => {
    const { bonuses } = buildCampaignTreeBonuses([{ act: 4, cat: "choice", title: "3 tatuagens", options: ["Tawhoa: +5 Dexterity ou +5% Lightning Resistance", "Ngamahu: +5 Strength ou +5% Fire Resistance"] }]);
    expect(bonuses.map(b => b.title)).toEqual(["Tawhoa", "Ngamahu"]);
    expect(bonuses[0].options.map(o => o.stats[0])).toEqual(["+5 Dexterity", "+5% Lightning Resistance"]);
  });

  it("splits each act into balanced clusters of at most three", () => {
    expect([1, 2, 3, 4, 5, 6, 8].map(campaignClusterSizes)).toEqual([[1], [2], [3], [2, 2], [3, 2], [3, 3], [3, 3, 2]]);
  });

  it("puts every node, choice or not, on the same ring just inside the frame", () => {
    const placed = layoutCampaignBonuses(1500);
    expect(placed).toHaveLength(CAMPAIGN_TREE_BONUSES.length);
    expect(placed.some(n => n.kind === "choice") && placed.some(n => n.kind !== "choice")).toBe(true);
    for (const node of placed) expect(Math.hypot(node.x, node.y)).toBeCloseTo(1500 * CAMPAIGN_RING_FACTOR, 3);
    // The frame band starts at about 0.88 of the ascendancy radius, so the ring sits on its inner edge.
    expect(CAMPAIGN_RING_FACTOR).toBeGreaterThan(0.85);
    expect(CAMPAIGN_RING_FACTOR).toBeLessThan(0.95);
    expect(layoutCampaignBonuses(0)).toEqual([]);
  });

  it("follows act order clockwise from the top-left and keeps clear of sockets and other nodes", () => {
    const placed = layoutCampaignBonuses(1500);
    const clock = (n: { x: number; y: number }) => (Math.atan2(n.x, -n.y) * 180 / Math.PI + 360) % 360;
    // Circular mean of an act's angles, so clusters that straddle 0° are handled.
    const centre = (act: number) => {
      const nodes = placed.filter(n => n.act === act);
      return clock({ x: nodes.reduce((sum, n) => sum + n.x, 0), y: nodes.reduce((sum, n) => sum + n.y, 0) });
    };
    const order = [1, 2, 3, 4].map(act => (centre(act) - 300 + 360) % 360);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    for (const node of placed) {
      for (const socket of CAMPAIGN_SOCKET_ANGLES) {
        expect(Math.abs((((clock(node) - socket) % 360) + 540) % 360 - 180)).toBeGreaterThanOrEqual(CAMPAIGN_SOCKET_CLEARANCE - 1e-6);
      }
    }
    for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
      expect(Math.hypot(placed[i].x - placed[j].x, placed[i].y - placed[j].y)).toBeGreaterThan(CAMPAIGN_NODE_RADIUS * 2);
    }
  });

  it("grows the disc and routes around the ascendancy's own nodes", () => {
    // A node crowding the rim, as in the Infiltrator: the disc grows so the ring clears it.
    const crowded = [{ x: 0, y: -1340, r: 80 }, { x: 1300, y: 0, r: 103 }];
    const radius = campaignAscendancyRadius(1500, crowded);
    expect(radius).toBeGreaterThan(1500);
    expect(campaignAscendancyRadius(1500, [{ x: 0, y: 500, r: 80 }])).toBe(1500);
    expect(campaignAscendancyRadius(0, crowded)).toBe(0);
    for (const node of layoutCampaignBonuses(radius, crowded)) {
      for (const o of crowded) expect(Math.hypot(node.x - o.x, node.y - o.y)).toBeGreaterThanOrEqual(o.r + CAMPAIGN_NODE_RADIUS);
    }
    // Even on a disc that is too small, a bonus is moved off an obstacle instead of overlapping it.
    const blocker = layoutCampaignBonuses(1500)[0];
    for (const node of layoutCampaignBonuses(1500, [{ x: blocker.x, y: blocker.y, r: 80 }])) {
      expect(Math.hypot(node.x - blocker.x, node.y - blocker.y)).toBeGreaterThanOrEqual(80 + CAMPAIGN_NODE_RADIUS);
    }
  });

  it("feeds base and chosen option stats, and attributes, without spending tree points", () => {
    const books = CAMPAIGN_TREE_BONUSES.filter(b => b.kind === "points").slice(0, 2);
    let sel = toggleCampaignBonus({}, lesson.id);
    expect(campaignSelectionStats(sel)).toEqual([]);
    sel = chooseCampaignOption(sel, lesson.id, 0);
    for (const book of books) sel = toggleCampaignBonus(sel, book.id);
    expect(campaignSelectionStats(sel)).toContain("30% increased Global Armour, Evasion and Energy Shield");
    expect(campaignSelectionPoints(sel)).toBe(4);
    expect(aggregatePassiveStats([{ stats: campaignSelectionStats(sel) }]).map(s => s.text)).toContain("+4 pontos passivos");
    const tattoo = CAMPAIGN_TREE_BONUSES.find(b => b.title === "Tawhoa")!;
    expect(extractTreeAttributes([{ stats: campaignSelectionStats(chooseCampaignOption({}, tattoo.id, 0)) }]).dex).toBe(5);
    expect(toggleCampaignBonus(sel, lesson.id)[lesson.id]).toBeUndefined();
  });

  it("diffs pending selections and sanitises stored data", () => {
    const saved = { [lesson.id]: 0 };
    expect(campaignSelectionDiff(saved, { [lesson.id]: 1 })).toEqual({ added: [lesson.id], removed: [] });
    expect(campaignSelectionDiff(saved, {})).toEqual({ added: [], removed: [lesson.id] });
    expect(sanitizeCampaignSelection({ [lesson.id]: 9, "campaign:a9:1": 0, x: 1 })).toEqual({ [lesson.id]: null });
    expect(sanitizeCampaignSelection("nope")).toBeUndefined();
    expect(findCampaignBonus("123")).toBeUndefined();
  });

  it("round-trips through .build JSON and old builds still load", () => {
    const build = { ...createEmptyBuild({ className: "Shadow" }), campaignBonuses: { [lesson.id]: 1 } };
    expect(parseDotBuildText(exportBuildToJson(build)).campaignBonuses).toEqual({ [lesson.id]: 1 });
    const old = { ...createEmptyBuild({ className: "Shadow" }) };
    expect(parseDotBuildText(exportBuildToJson(old)).campaignBonuses).toBeUndefined();
  });
});
