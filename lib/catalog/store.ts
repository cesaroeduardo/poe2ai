import bundledCatalog from "@/data/guide-catalog/normalized.json";
import { isMockMode } from "@/lib/ggg/mock";
import { createServiceClient } from "@/lib/supabase/server";
import type { CatalogArea, CatalogBonus, CatalogGuideStep, NormalizedCatalog } from "@/lib/catalog/types";

const FALLBACK_CATALOG = bundledCatalog as unknown as NormalizedCatalog;

function normalizeLookup(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function normalizeAreaId(raw: string) {
  return raw.trim().toLowerCase().replace(/^c_(?=(g|p)\d)/, "");
}

function hasSupabaseConfig() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

let cachedCatalog: { expiresAt: number; data: NormalizedCatalog } | null = null;
const CACHE_TTL_MS = 60_000;

async function loadCatalogFromSupabase(): Promise<NormalizedCatalog | null> {
  if (isMockMode() || !hasSupabaseConfig()) return null;
  try {
    const supabase = createServiceClient();
    const { data: version, error: versionError } = await supabase
      .from("catalog_versions")
      .select("id, source_repo, source_commit")
      .eq("is_active", true)
      .order("imported_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (versionError || !version) return null;

    const [areasRes, stepsRes, bonusesRes] = await Promise.all([
      supabase
        .from("catalog_areas")
        .select("area_id, act, name_en, name_pt, town, level_min, level_max")
        .eq("version_id", version.id),
      supabase
        .from("catalog_guide_steps")
        .select("step_id, act, position, area_id, kind, title_pt, title_en, target_area_id, notes, rewards")
        .eq("version_id", version.id)
        .order("position", { ascending: true }),
      supabase
        .from("catalog_bonuses")
        .select("bonus_id, act, area_id, category, title, how, value")
        .eq("version_id", version.id)
    ]);

    if (areasRes.error || stepsRes.error || bonusesRes.error || !areasRes.data?.length) {
      return null;
    }

    const areas: CatalogArea[] = areasRes.data.map((row) => ({
      areaId: row.area_id,
      act: row.act,
      nameEn: row.name_en,
      namePt: row.name_pt,
      town: Boolean(row.town),
      levelMin: row.level_min,
      levelMax: row.level_max
    }));

    const guideSteps: CatalogGuideStep[] = (stepsRes.data ?? []).map((row) => {
      const notes = row.notes && typeof row.notes === "object" ? (row.notes as { pt?: string[]; en?: string[] }) : {};
      return {
        stepId: row.step_id,
        act: row.act,
        position: row.position,
        areaId: row.area_id,
        kind: row.kind,
        titlePt: row.title_pt,
        titleEn: row.title_en,
        targetAreaId: row.target_area_id,
        notes: {
          pt: Array.isArray(notes.pt) ? notes.pt : [],
          en: Array.isArray(notes.en) ? notes.en : []
        },
        rewards: Array.isArray(row.rewards) ? row.rewards : []
      };
    });

    const bonuses: CatalogBonus[] = (bonusesRes.data ?? []).map((row) => ({
      bonusId: row.bonus_id,
      act: row.act,
      areaId: row.area_id,
      category: row.category,
      title: row.title,
      how: row.how,
      value: row.value !== null && row.value !== undefined ? Number(row.value) : null
    }));

    return {
      sourceRepo: version.source_repo,
      sourceCommit: version.source_commit,
      counts: {
        areas: areas.length,
        guideSteps: guideSteps.length,
        bonuses: bonuses.length
      },
      areas,
      guideSteps,
      bonuses
    };
  } catch {
    return null;
  }
}

export async function getCatalog(): Promise<NormalizedCatalog> {
  if (cachedCatalog && cachedCatalog.expiresAt > Date.now()) {
    return cachedCatalog.data;
  }
  const fromDb = await loadCatalogFromSupabase();
  const data = fromDb ?? FALLBACK_CATALOG;
  cachedCatalog = { expiresAt: Date.now() + CACHE_TTL_MS, data };
  return data;
}

export function clearCatalogCache() {
  cachedCatalog = null;
}

export function findAreaInCatalog(catalog: NormalizedCatalog, query: string): CatalogArea | null {
  const cleanedId = normalizeAreaId(query);
  const byId = catalog.areas.find((a) => a.areaId.toLowerCase() === cleanedId);
  if (byId) return byId;

  const q = normalizeLookup(query);
  if (!q) return null;

  const exactName = catalog.areas.find(
    (a) => normalizeLookup(a.nameEn) === q || (a.namePt && normalizeLookup(a.namePt) === q)
  );
  if (exactName) return exactName;

  const partial = catalog.areas.find(
    (a) => normalizeLookup(a.nameEn).includes(q) || (a.namePt && normalizeLookup(a.namePt).includes(q))
  );
  return partial ?? null;
}

export type AreaDetail = {
  area: {
    id: string;
    nameEn: string;
    namePt: string;
    act: number | null;
    town: boolean;
    levelMin: number | null;
    levelMax: number | null;
  };
  guideSteps: Array<{
    stepId: string;
    act: number;
    position: number;
    kind: string | null;
    titlePt: string | null;
    titleEn: string | null;
    targetAreaId: string | null;
    notes: string[];
    notesEn: string[];
    rewards: CatalogGuideStep["rewards"];
  }>;
  bonuses: Array<{
    bonusId: string;
    act: number | null;
    category: string | null;
    title: string;
    titleEn?: string | null;
    how: string | null;
    howEn?: string | null;
    value: number | null;
  }>;
  nextSteps: Array<{
    stepId: string;
    areaId: string;
    titlePt: string | null;
    titleEn: string | null;
  }>;
  catalogVersion: string;
  attribution: string;
};

export async function getCatalogAreaDetail(areaQuery: string): Promise<AreaDetail | null> {
  const catalog = await getCatalog();
  const area = findAreaInCatalog(catalog, areaQuery);
  if (!area) return null;

  const matchingSteps = catalog.guideSteps
    .filter((step) => step.areaId === area.areaId)
    .sort((a, b) => a.position - b.position);

  const lastPosition = matchingSteps.length > 0 ? matchingSteps[matchingSteps.length - 1].position : null;
  const nextSteps =
    lastPosition !== null
      ? catalog.guideSteps
          .filter((step) => step.position > lastPosition && step.act === area.act)
          .slice(0, 3)
          .map((step) => ({
            stepId: step.stepId,
            areaId: step.areaId,
            titlePt: step.titlePt,
            titleEn: step.titleEn
          }))
      : [];

  const bonuses = catalog.bonuses
    .filter((bonus) => bonus.areaId === area.areaId)
    .map((bonus) => ({
      bonusId: bonus.bonusId,
      act: bonus.act,
      category: bonus.category,
      title: bonus.title,
      ...(bonus.titleEn ? { titleEn: bonus.titleEn } : {}),
      how: bonus.how,
      ...(bonus.howEn ? { howEn: bonus.howEn } : {}),
      value: bonus.value
    }));

  return {
    area: {
      id: area.areaId,
      nameEn: area.nameEn,
      namePt: area.namePt ?? area.nameEn,
      act: area.act,
      town: area.town,
      levelMin: area.levelMin,
      levelMax: area.levelMax
    },
    guideSteps: matchingSteps.map((step) => ({
      stepId: step.stepId,
      act: step.act,
      position: step.position,
      kind: step.kind,
      titlePt: step.titlePt,
      titleEn: step.titleEn,
      targetAreaId: step.targetAreaId,
      notes: step.notes.pt,
      notesEn: step.notes.en,
      rewards: step.rewards
    })),
    bonuses,
    nextSteps,
    catalogVersion: catalog.sourceCommit,
    attribution: `Guia do Exilado (${catalog.sourceRepo}@${catalog.sourceCommit}, MIT, zahduk)`
  };
}
