import { describe, expect, it } from "vitest";
import {
  buildCampaignTreeBonuses,
  CAMPAIGN_NODE_RADIUS,
  CAMPAIGN_SOCKET_ANGLES,
  CAMPAIGN_SOCKET_CLEARANCE,
  campaignAscendancyRadius,
  campaignClusterSizes,
  campaignBonusState,
  setCampaignBonusState,
  CAMPAIGN_EXCLUDED_ENTRIES,
  CAMPAIGN_RING_FACTOR,
  CAMPAIGN_ACT_ANGLES,
  CAMPAIGN_INNER_ROW_OFFSET,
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

  it("puts every node, choice or not, on the frame band (inner zig-zag row only for crowded acts)", () => {
    const placed = layoutCampaignBonuses(1500);
    const ring = 1500 * CAMPAIGN_RING_FACTOR;
    expect(placed).toHaveLength(CAMPAIGN_TREE_BONUSES.length);
    expect(placed.some(n => n.kind === "choice") && placed.some(n => n.kind !== "choice")).toBe(true);
    for (const node of placed) {
      const r = Math.hypot(node.x, node.y);
      expect(Math.abs(r - ring) < 1e-6 || Math.abs(r - (ring - CAMPAIGN_INNER_ROW_OFFSET)) < 1e-6).toBe(true);
    }
    // Acts that fit stay entirely on the band.
    for (const node of placed.filter(n => n.act !== 4)) expect(Math.hypot(node.x, node.y)).toBeCloseTo(ring, 6);
    // The sprite's metal band sits at ≈0.97–1.01 of the ascendancy radius: the ring is centred on it.
    expect(CAMPAIGN_RING_FACTOR).toBeGreaterThanOrEqual(0.97);
    expect(CAMPAIGN_RING_FACTOR).toBeLessThanOrEqual(1.01);
    expect(CAMPAIGN_NODE_RADIUS).toBeGreaterThanOrEqual(72);
    expect(layoutCampaignBonuses(0)).toEqual([]);
  });

  it("starts Act 1 at 1 o'clock and places later acts clockwise", () => {
    const anchors = [1, 2, 3, 4, 5, 6].map(act => ({
      id: `campaign:act-${act}`, act, title: "", kind: "stat" as const, stats: [], options: [], points: 0
    }));
    const placed = layoutCampaignBonuses(1500, [...anchors].reverse());
    const clock = (x: number, y: number) => Math.round((Math.atan2(x, -y) * 180 / Math.PI + 360) % 360);
    expect(placed.map(({ act, x, y }) => [act, clock(x, y)]))
      .toEqual([[1, 30], [2, 90], [3, 150], [4, 210], [5, 270], [6, 330]]);
    expect(placed[0].x).toBeGreaterThan(0);
    expect(placed[0].y).toBeLessThan(0);
  });

  for (const radius of [1500, 1700]) it(`keeps every act in its own sextant, clockwise from 1 o'clock (R=${radius})`, () => {
    const placed = layoutCampaignBonuses(radius);
    const clock = (n: { x: number; y: number }) => (Math.atan2(n.x, -n.y) * 180 / Math.PI + 360) % 360;
    for (const node of placed) {
      const offset = Math.abs((((clock(node) - CAMPAIGN_ACT_ANGLES[node.act]) % 360) + 540) % 360 - 180);
      expect(offset).toBeLessThanOrEqual(30 - CAMPAIGN_SOCKET_CLEARANCE + 1e-6);
      for (const socket of CAMPAIGN_SOCKET_ANGLES) {
        expect(Math.abs((((clock(node) - socket) % 360) + 540) % 360 - 180)).toBeGreaterThanOrEqual(CAMPAIGN_SOCKET_CLEARANCE - 1e-6);
      }
    }
    // Clockwise within each act too.
    for (const act of [1, 2, 3, 4]) {
      const angles = placed.filter(n => n.act === act).map(n => ((clock(n) - CAMPAIGN_ACT_ANGLES[act] + 540) % 360));
      expect(angles).toEqual([...angles].sort((a, b) => a - b));
    }
    for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
      expect(Math.hypot(placed[i].x - placed[j].x, placed[i].y - placed[j].y)).toBeGreaterThanOrEqual(CAMPAIGN_NODE_RADIUS * 2);
    }
  });

  it("grows the disc so both ring rows clear the ascendancy's own nodes", () => {
    // A node crowding the rim, as in the Infiltrator: the disc grows so the ring clears it.
    const crowded = [{ x: 0, y: -1340, r: 80 }, { x: 1300, y: 0, r: 103 }, { x: -900, y: 900, r: 103 }];
    const radius = campaignAscendancyRadius(1500, crowded);
    expect(radius).toBeGreaterThan(1500);
    expect(campaignAscendancyRadius(1500, [{ x: 0, y: 500, r: 80 }])).toBe(1500);
    expect(campaignAscendancyRadius(0, crowded)).toBe(0);
    for (const node of layoutCampaignBonuses(radius)) {
      for (const o of crowded) expect(Math.hypot(node.x - o.x, node.y - o.y)).toBeGreaterThanOrEqual(o.r + CAMPAIGN_NODE_RADIUS);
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

  it("sets a bonus state directly: not acquired, acquired, or one option", () => {
    const life = CAMPAIGN_TREE_BONUSES.find(b => b.title === "+20 Maximum Life")!;
    let sel = setCampaignBonusState({}, life.id, "acquired");
    expect(campaignBonusState(sel, life.id)).toBe("acquired");
    expect(campaignSelectionStats(sel)).toEqual(["+20 Maximum Life"]);
    sel = setCampaignBonusState(sel, lesson.id, 1);
    expect(campaignBonusState(sel, lesson.id)).toBe(1);
    sel = setCampaignBonusState(sel, lesson.id, 0);
    expect(campaignBonusState(sel, lesson.id)).toBe(0);
    // Choice bonuses need an option; out-of-range options and unknown ids change nothing.
    expect(setCampaignBonusState(sel, lesson.id, "acquired")).toBe(sel);
    expect(setCampaignBonusState(sel, lesson.id, 7)).toBe(sel);
    expect(setCampaignBonusState(sel, "campaign:nope", 0)).toBe(sel);
    sel = setCampaignBonusState(sel, life.id, "none");
    expect(campaignBonusState(sel, life.id)).toBe("none");
    expect(Object.keys(sel)).toEqual([lesson.id]);
  });
});
