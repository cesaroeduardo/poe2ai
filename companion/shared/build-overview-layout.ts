/** Panels of the build overview (gear, skills and tree side by side; notes optional). */
export type OverviewPanel = "gear" | "skills" | "tree" | "notes";

export type BuildOverviewLayout = {
  /** Left column width, % of the overview. */
  left: number;
  /** Gear height, % of the left column. */
  gear: number;
  /** False lets gear size itself to its content. */
  gearManual?: boolean;
  /** Notes height, % of the left column (when shown). */
  notesSize: number;
  notes: boolean;
  maximized: OverviewPanel | null;
};

export const DEFAULT_OVERVIEW_LAYOUT: BuildOverviewLayout = { left: 40, gear: 50, notesSize: 28, notes: false, maximized: null };

export const OVERVIEW_LIMITS = {
  left: [24, 70],
  gear: [20, 80],
  notesSize: [15, 50]
} as const;

const PANELS: readonly OverviewPanel[] = ["gear", "skills", "tree", "notes"];

export function clampOverview(key: keyof typeof OVERVIEW_LIMITS, value: number): number {
  const [min, max] = OVERVIEW_LIMITS[key];
  return Number.isFinite(value) ? Math.round(Math.min(max, Math.max(min, value)) * 10) / 10 : DEFAULT_OVERVIEW_LAYOUT[key];
}

/** Reads a stored layout; anything missing or out of range falls back to safe values. */
export function parseOverviewLayout(raw: string | null | undefined): BuildOverviewLayout {
  let value: Record<string, unknown> = {};
  try { value = raw ? JSON.parse(raw) as Record<string, unknown> : {}; } catch { value = {}; }
  if (!value || typeof value !== "object" || Array.isArray(value)) value = {};
  const num = (key: keyof typeof OVERVIEW_LIMITS) => clampOverview(key, typeof value[key] === "number" ? value[key] as number : DEFAULT_OVERVIEW_LAYOUT[key]);
  const notes = typeof value.notes === "boolean" ? value.notes : DEFAULT_OVERVIEW_LAYOUT.notes;
  const maximized = PANELS.includes(value.maximized as OverviewPanel) ? value.maximized as OverviewPanel : null;
  return {
    left: num("left"), gear: num("gear"),
    ...(typeof value.gearManual === "boolean" ? { gearManual: value.gearManual } : {}),
    notesSize: num("notesSize"), notes,
    maximized: maximized === "notes" && !notes ? null : maximized
  };
}

/** Gear and notes share the left column with skills; keep skills at least this tall (%). */
export const MIN_SKILLS_SHARE = 15;

export function overviewRows(layout: BuildOverviewLayout): { gear: number; skills: number; notes: number } {
  const notes = layout.notes ? layout.notesSize : 0;
  const gear = Math.min(layout.gear, 100 - notes - MIN_SKILLS_SHARE);
  return { gear, notes, skills: 100 - gear - notes };
}
