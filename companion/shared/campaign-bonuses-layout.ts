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
 * so its dark band spans ≈0.88–1.06 × `ascRadius` with the six clover sockets (at 0°, 60°, …)
 * bulging out of it. Bonuses sit on the inner edge of that band.
 *
 * Each act owns one arc between two sockets, in clock degrees (0 = 12 o'clock, clockwise), going
 * clockwise from top-left like GGG's screenshot. Acts 5 and 6 have no guide data yet; their arcs stay empty.
 */
export const CAMPAIGN_ACT_ANGLES: Readonly<Record<number, number>> = { 1: 330, 2: 30, 3: 90, 4: 150, 5: 210, 6: 270 };
/** Ring radius as a multiple of the ascendancy radius: on the inner edge of the frame band. */
export const CAMPAIGN_RING_FACTOR = 0.9;
/** Distance between neighbouring nodes of a cluster, in tree units along the rim. */
export const CAMPAIGN_NODE_SPACING = 142;
/** Extra rim distance between two clusters of the same act. */
export const CAMPAIGN_GROUP_GAP = 90;
/** Clusters hold at most this many nodes. */
export const CAMPAIGN_GROUP_SIZE = 3;
/** Same scale as the small ascendancy nodes (80), a bit smaller so three fit between sockets. */
export const CAMPAIGN_NODE_RADIUS = 64;
/** Frame sockets sit at these clock angles; keep nodes this many degrees clear of them. */
export const CAMPAIGN_SOCKET_ANGLES = [0, 60, 120, 180, 240, 300] as const;
export const CAMPAIGN_SOCKET_CLEARANCE = 9;
/** Minimum free space between a campaign node and an ascendancy node. */
export const CAMPAIGN_OBSTACLE_GAP = 10;

export type CampaignBonusPlacement = CampaignTreeBonus & { x: number; y: number };
export type CampaignObstacle = { x: number; y: number; r: number };

/**
 * Radius of the ascendancy disc once the campaign ring is shown. Some ascendancies use almost
 * the whole disc, so grow it just enough for the ring (on the frame's inner edge) to clear
 * every one of the ascendancy's own nodes.
 */
export function campaignAscendancyRadius(baseRadius: number, obstacles: readonly CampaignObstacle[] = []): number {
  if (!(baseRadius > 0)) return baseRadius;
  const needed = Math.max(0, ...obstacles.map(o => Math.hypot(o.x, o.y) + o.r + CAMPAIGN_NODE_RADIUS + CAMPAIGN_OBSTACLE_GAP));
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
 * `obstacles` are the ascendancy's own nodes (same coordinates); a bonus never overlaps one,
 * it slides along the rim to the next free spot.
 */
export function layoutCampaignBonuses(
  ascRadius: number,
  obstacles: readonly CampaignObstacle[] = [],
  bonuses: readonly CampaignTreeBonus[] = CAMPAIGN_TREE_BONUSES
): CampaignBonusPlacement[] {
  if (!(ascRadius > 0)) return [];
  const ring = ascRadius * CAMPAIGN_RING_FACTOR;
  const perDegree = (ring * Math.PI) / 180;
  const at = (degrees: number) => {
    const radians = (degrees * Math.PI) / 180;
    return { x: ring * Math.sin(radians), y: -ring * Math.cos(radians) };
  };
  const clear = (degrees: number) => {
    const delta = (angle: number) => Math.abs((((degrees - angle) % 360) + 540) % 360 - 180);
    if (CAMPAIGN_SOCKET_ANGLES.some(angle => delta(angle) < CAMPAIGN_SOCKET_CLEARANCE)) return false;
    const point = at(degrees);
    return obstacles.every(o => Math.hypot(o.x - point.x, o.y - point.y) >= o.r + CAMPAIGN_NODE_RADIUS + CAMPAIGN_OBSTACLE_GAP);
  };
  const byAct = new Map<number, CampaignTreeBonus[]>();
  for (const bonus of bonuses) byAct.set(bonus.act, [...(byAct.get(bonus.act) ?? []), bonus]);
  const placed: CampaignBonusPlacement[] = [];
  for (const [act, group] of [...byAct].sort((a, b) => a[0] - b[0])) {
    const centre = CAMPAIGN_ACT_ANGLES[act];
    if (centre == null) continue;
    const sizes = campaignClusterSizes(group.length);
    const step = CAMPAIGN_NODE_SPACING / perDegree;
    const gap = CAMPAIGN_GROUP_GAP / perDegree;
    const width = (group.length - sizes.length) * step + (sizes.length - 1) * (step + gap);
    let degrees = centre - width / 2;
    let index = 0;
    sizes.forEach((size, cluster) => {
      for (let n = 0; n < size; n++) {
        if (index > 0) degrees += n === 0 ? step + gap : step;
        // Slide clockwise past sockets and ascendancy nodes (bounded, so a bad layout cannot hang).
        for (let guard = 0; !clear(degrees) && guard < 360; guard++) degrees += 0.5;
        placed.push({ ...group[index], ...at(degrees) });
        index++;
      }
      void cluster;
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

/** What a pending selection changes relative to the saved one (an option change counts as added). */
export function campaignSelectionDiff(saved: CampaignSelection | undefined, pending: CampaignSelection | undefined) {
  const before = saved ?? {}, after = pending ?? {};
  const added = Object.keys(after).filter(id => !(id in before) || before[id] !== after[id]);
  const removed = Object.keys(before).filter(id => !(id in after));
  return { added, removed };
}

export const campaignSelectionKey = (selection: CampaignSelection | undefined) =>
  Object.keys(selection ?? {}).sort().map(id => `${id}=${selection?.[id] ?? ""}`).join(",");
