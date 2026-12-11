/**
 * PROVISIONAL campaign bonus nodes for the ascendancy circle.
 *
 * GGG's in-game 1.0 tree shows campaign rewards as small nodes on the inner rim of the
 * ascendancy circle, but the official export (grindinggear/poe2-skilltree-export 1.0.0,
 * commit 73854d1) does not contain them yet. Until it does, this module builds them from the
 * community campaign guide already vendored in the repo (vendor/guia/campaign-bonuses.json)
 * and places one cluster per act on the ring with our own approximate angles.
 *
 * When GGG publishes these nodes, replace this module with the export's data and positions.
 * Nothing here invents stats: every stat line is copied from the guide data.
 */
import campaignBonusesData from "../vendor/guia/campaign-bonuses.json";

type GuideBonus = {
  act: number;
  cat: string;
  title: string;
  where?: string;
  area?: string;
  how?: string;
  value?: number;
  options?: string[];
  warn?: string;
};

export type CampaignBonusOption = { label: string; stats: string[] };

export type CampaignTreeBonus = {
  /** Stable id stored in builds. Prefixed so it can never collide with GGG node ids. */
  id: string;
  act: number;
  title: string;
  where?: string;
  how?: string;
  warn?: string;
  kind: "stat" | "choice" | "points";
  /** Stats granted just by allocating the bonus. */
  stats: string[];
  /** Mutually exclusive options; the build stores the chosen index. */
  options: CampaignBonusOption[];
  /** Passive skill points granted (not counted as spent tree points). */
  points: number;
  /** Short text drawn on the node, e.g. "2" for a +2 passive points book. */
  glyph?: string;
};

/** Allocated campaign bonuses: id -> chosen option index (null while no option is chosen). */
export type CampaignSelection = Record<string, number | null>;

/** Guide entries that are items or crafting benches, not character bonuses. */
const EXCLUDED_CATEGORIES = new Set(["other"]);

function splitOption(raw: string): CampaignBonusOption {
  const colon = raw.indexOf(": ");
  if (colon > 0) return { label: raw.slice(0, colon), stats: [raw.slice(colon + 2)] };
  const dot = raw.indexOf(" · ");
  if (dot > 0) return { label: raw.slice(0, dot), stats: [raw.slice(dot + 3)] };
  return { label: raw, stats: [raw] };
}

export function buildCampaignTreeBonuses(entries: GuideBonus[]): { bonuses: CampaignTreeBonus[]; excluded: GuideBonus[] } {
  const bonuses: CampaignTreeBonus[] = [];
  const excluded: GuideBonus[] = [];
  // Ids come from the guide's area code and the title, so reordering the guide keeps saved choices.
  const used = new Set<string>();
  const slug = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const makeId = (entry: GuideBonus, title: string) => {
    const base = `campaign:${entry.area || `a${entry.act}`}:${slug(title)}`;
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    return id;
  };

  for (const entry of entries) {
    if (!entry || typeof entry.act !== "number" || EXCLUDED_CATEGORIES.has(entry.cat)) {
      if (entry) excluded.push(entry);
      continue;
    }
    const base = { act: entry.act, where: entry.where, how: entry.how, warn: entry.warn };
    if (entry.cat === "passive") {
      const points = typeof entry.value === "number" ? entry.value : 0;
      bonuses.push({ ...base, id: makeId(entry, entry.title), title: entry.title, kind: "points", stats: [entry.title], options: [], points, glyph: points ? String(points) : undefined });
      continue;
    }
    const options = entry.options ?? [];
    if (entry.cat === "choice" && options.length) {
      // Several independent picks in one reward (e.g. three tattoos, each "A ou B"): one node per pick.
      if (options.every(option => option.includes(" ou "))) {
        for (const option of options) {
          const { label, stats } = splitOption(option);
          const alternatives = stats[0].split(" ou ").map(text => ({ label: text, stats: [text] }));
          bonuses.push({ ...base, id: makeId(entry, label), title: label, kind: "choice", stats: [], options: alternatives, points: 0 });
        }
        continue;
      }
      // "+1 Charm Slot e bônus de Charm": the leading "+..." part is granted regardless of the option.
      const granted = entry.title.startsWith("+") ? [entry.title.split(" e ")[0]] : [];
      bonuses.push({ ...base, id: makeId(entry, entry.title), title: entry.title, kind: "choice", stats: granted, options: options.map(splitOption), points: 0 });
      continue;
    }
    bonuses.push({ ...base, id: makeId(entry, entry.title), title: entry.title, kind: "stat", stats: [entry.title], options: [], points: 0 });
  }
  return { bonuses, excluded };
}

const built = buildCampaignTreeBonuses((campaignBonusesData as { bonuses?: GuideBonus[] }).bonuses ?? []);
export const CAMPAIGN_TREE_BONUSES: readonly CampaignTreeBonus[] = built.bonuses;
/** Guide entries left off the ring (items and benches). */
export const CAMPAIGN_EXCLUDED_ENTRIES: readonly GuideBonus[] = built.excluded;
const BY_ID = new Map(CAMPAIGN_TREE_BONUSES.map(bonus => [bonus.id, bonus]));
export const findCampaignBonus = (id: string) => BY_ID.get(id);
export const isCampaignBonusId = (id: string) => id.startsWith("campaign:");

/**
 * Provisional layout, measured against the ascendancy disc that BuildViews draws:
 * the art fills `ascRadius`, and the `maincircle` frame sprite is drawn 2.61 × `ascRadius` wide,
 * so its thin metal band sits at ≈0.97–1.01 × `ascRadius` (measured on the sprite) with six clover sockets (at 0°, 60°, …).
 * Bonuses sit on the band itself, like GGG's in-game tree.
 *
 * The sockets split the ring into six sextants; each act owns one, clockwise from the top-left
 * (clock degrees, 0 = 12 o'clock). Acts 5 and 6 have no guide data yet, so their sextants stay empty.
 */
export const CAMPAIGN_ACT_ANGLES: Readonly<Record<number, number>> = { 1: 330, 2: 30, 3: 90, 4: 150, 5: 210, 6: 270 };
/** Ring radius as a multiple of the ascendancy radius: centred on the frame band. */
export const CAMPAIGN_RING_FACTOR = 0.99;
/** About the size of the ascendancy's small nodes (80). */
export const CAMPAIGN_NODE_RADIUS = 76;
/** Free space between neighbouring nodes, in tree units. */
export const CAMPAIGN_NODE_GAP = 8;
/** Distance between neighbouring nodes of a cluster, in tree units along the rim. */
export const CAMPAIGN_NODE_SPACING = CAMPAIGN_NODE_RADIUS * 2 + CAMPAIGN_NODE_GAP;
/** Extra rim distance between two clusters of the same act. */
export const CAMPAIGN_GROUP_GAP = 60;
/** Clusters hold at most this many nodes. */
export const CAMPAIGN_GROUP_SIZE = 3;
/** Frame sockets sit at these clock angles; node centres stay this many degrees clear of them. */
export const CAMPAIGN_SOCKET_ANGLES = [0, 60, 120, 180, 240, 300] as const;
export const CAMPAIGN_SOCKET_CLEARANCE = 10;
/** Acts too long for one row zig-zag onto a second row this far inside the band. */
export const CAMPAIGN_INNER_ROW_OFFSET = Math.round(CAMPAIGN_NODE_RADIUS * 1.6);
/** Minimum free space between a campaign node and an ascendancy node. */
export const CAMPAIGN_OBSTACLE_GAP = 10;

export type CampaignBonusPlacement = CampaignTreeBonus & { x: number; y: number };
export type CampaignObstacle = { x: number; y: number; r: number };

/**
 * Radius of the ascendancy disc once the campaign ring is shown. Some ascendancies use almost
 * the whole disc, so grow it just enough for both ring rows to clear the ascendancy's own nodes.
 */
export function campaignAscendancyRadius(baseRadius: number, obstacles: readonly CampaignObstacle[] = []): number {
  if (!(baseRadius > 0)) return baseRadius;
  const reach = Math.max(0, ...obstacles.map(o => Math.hypot(o.x, o.y) + o.r));
  if (!reach) return baseRadius;
  const needed = reach + CAMPAIGN_OBSTACLE_GAP + CAMPAIGN_NODE_RADIUS + CAMPAIGN_INNER_ROW_OFFSET;
  return Math.max(baseRadius, needed / CAMPAIGN_RING_FACTOR);
}

/** Splits n bonuses into balanced clusters of at most CAMPAIGN_GROUP_SIZE. */
export function campaignClusterSizes(count: number): number[] {
  if (count <= 0) return [];
  const groups = Math.ceil(count / CAMPAIGN_GROUP_SIZE);
  return Array.from({ length: groups }, (_, i) => Math.floor(count / groups) + (i < count % groups ? 1 : 0));
}

/**
 * Positions relative to the centre of the ascendancy circle (the tree's 0,0 when centred).
 * Every act stays inside its own sextant: clusters of up to three along the band when they fit,
 * evenly spread when they only fit without cluster gaps, and zig-zagged over two rows otherwise.
 */
export function layoutCampaignBonuses(
  ascRadius: number,
  bonuses: readonly CampaignTreeBonus[] = CAMPAIGN_TREE_BONUSES
): CampaignBonusPlacement[] {
  if (!(ascRadius > 0)) return [];
  const ring = ascRadius * CAMPAIGN_RING_FACTOR;
  const at = (degrees: number, radius: number) => {
    const radians = (degrees * Math.PI) / 180;
    return { x: radius * Math.sin(radians), y: -radius * Math.cos(radians) };
  };
  const degreesFor = (distance: number) => (distance / ring) * (180 / Math.PI);
  const usable = 60 - 2 * CAMPAIGN_SOCKET_CLEARANCE;
  const byAct = new Map<number, CampaignTreeBonus[]>();
  for (const bonus of bonuses) byAct.set(bonus.act, [...(byAct.get(bonus.act) ?? []), bonus]);
  const placed: CampaignBonusPlacement[] = [];
  for (const [act, group] of [...byAct].sort((a, b) => a[0] - b[0])) {
    const centre = CAMPAIGN_ACT_ANGLES[act];
    if (centre == null || !group.length) continue;
    const sizes = campaignClusterSizes(group.length);
    const step = degreesFor(CAMPAIGN_NODE_SPACING);
    const clustered = (group.length - sizes.length) * step + (sizes.length - 1) * (step + degreesFor(CAMPAIGN_GROUP_GAP));
    if (clustered <= usable) {
      let degrees = centre - clustered / 2;
      let index = 0;
      sizes.forEach((size, cluster) => {
        for (let n = 0; n < size; n++, index++) {
          if (index > 0) degrees += n === 0 && cluster > 0 ? step + degreesFor(CAMPAIGN_GROUP_GAP) : step;
          placed.push({ ...group[index], ...at(degrees, ring) });
        }
      });
      continue;
    }
    // Too long for one row: spread evenly; zig-zag inwards when even that would overlap.
    const span = Math.min(usable, (group.length - 1) * step);
    const gap = group.length > 1 ? span / (group.length - 1) : 0;
    const zigzag = gap < step;
    group.forEach((bonus, index) => {
      const degrees = centre - span / 2 + index * gap;
      placed.push({ ...bonus, ...at(degrees, zigzag && index % 2 ? ring - CAMPAIGN_INNER_ROW_OFFSET : ring) });
    });
  }
  return placed;
}

/** Accepts only known ids and valid option indexes, so old or edited builds load safely. */
export function sanitizeCampaignSelection(raw: unknown): CampaignSelection | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: CampaignSelection = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    const bonus = BY_ID.get(id);
    if (!bonus) continue;
    out[id] = typeof value === "number" && Number.isInteger(value) && value >= 0 && value < bonus.options.length ? value : null;
  }
  return out;
}

/** Stat lines granted by a selection: base stats plus the chosen option's stats. */
export function campaignSelectionStats(selection: CampaignSelection | undefined): string[] {
  if (!selection) return [];
  return Object.entries(selection).flatMap(([id, choice]) => {
    const bonus = BY_ID.get(id);
    if (!bonus) return [];
    const option = choice == null ? undefined : bonus.options[choice];
    return [...bonus.stats, ...(option?.stats ?? [])];
  });
}

/** Passive points granted by allocated campaign books. They do not spend tree points. */
export function campaignSelectionPoints(selection: CampaignSelection | undefined): number {
  return Object.keys(selection ?? {}).reduce((sum, id) => sum + (BY_ID.get(id)?.points ?? 0), 0);
}

export function toggleCampaignBonus(selection: CampaignSelection, id: string): CampaignSelection {
  if (!BY_ID.has(id)) return selection;
  const next = { ...selection };
  if (id in next) delete next[id];
  else next[id] = null;
  return next;
}

export function chooseCampaignOption(selection: CampaignSelection, id: string, option: number): CampaignSelection {
  const bonus = BY_ID.get(id);
  if (!bonus || option < 0 || option >= bonus.options.length) return selection;
  return { ...selection, [id]: option };
}

/**
 * A campaign bonus is acquired or not, independent of tree points: no path, no orphan removal,
 * no passive-point cost. "none" clears it, "acquired" marks a bonus without options, and a
 * number picks that option.
 */
export type CampaignBonusState = "none" | "acquired" | number;

export function campaignBonusState(selection: CampaignSelection | undefined, id: string): CampaignBonusState {
  if (!selection || !(id in selection)) return "none";
  const choice = selection[id];
  return choice == null ? "acquired" : choice;
}

export function setCampaignBonusState(selection: CampaignSelection, id: string, state: CampaignBonusState): CampaignSelection {
  const bonus = BY_ID.get(id);
  if (!bonus) return selection;
  if (state === "none") {
    if (!(id in selection)) return selection;
    const next = { ...selection };
    delete next[id];
    return next;
  }
  if (state === "acquired") return bonus.options.length ? selection : { ...selection, [id]: null };
  return state >= 0 && state < bonus.options.length ? { ...selection, [id]: state } : selection;
}

/** What a pending selection changes relative to the saved one (an option change counts as added). */
export function campaignSelectionDiff(saved: CampaignSelection | undefined, pending: CampaignSelection | undefined) {
  const before = saved ?? {}, after = pending ?? {};
  const added = Object.keys(after).filter(id => !(id in before) || before[id] !== after[id]);
  const removed = Object.keys(before).filter(id => !(id in after));
  return { added, removed };
}

export const campaignSelectionKey = (selection: CampaignSelection | undefined) =>
  Object.keys(selection ?? {}).sort().map(id => `${id}=${selection?.[id] ?? ""}`).join(",");
