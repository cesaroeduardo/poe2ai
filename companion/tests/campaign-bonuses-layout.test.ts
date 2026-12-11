import { describe, expect, it } from "vitest";
import {
  buildCampaignTreeBonuses,
  CAMPAIGN_ACT_ANGLES,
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

  it("places each act as a cluster on the ring at its anchor angle", () => {
    const placed = layoutCampaignBonuses(1500);
    expect(placed).toHaveLength(CAMPAIGN_TREE_BONUSES.length);
    for (const node of placed) expect(Math.hypot(node.x, node.y)).toBeCloseTo(1500 * CAMPAIGN_RING_FACTOR, 3);
    const act1 = placed.filter(n => n.act === 1);
    const meanAngle = Math.atan2(act1.reduce((s, n) => s + n.x, 0), -act1.reduce((s, n) => s + n.y, 0)) * 180 / Math.PI;
    expect((meanAngle + 360) % 360).toBeCloseTo(CAMPAIGN_ACT_ANGLES[1], 0);
    expect(layoutCampaignBonuses(0)).toEqual([]);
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
