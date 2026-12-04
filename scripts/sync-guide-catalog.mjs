#!/usr/bin/env node
/**
 * Syncs, validates, normalizes, and optionally loads the Guia do Exilado catalog
 * and credited item parser modules into poe2ai (and companion/vendor/guia).
 *
 * Usage:
 *   node scripts/sync-guide-catalog.mjs [--source E:\dev2\guia-do-exilado] [--commit 35a78c9] [--push-supabase] [--skip-companion]
 *
 * Running this script twice in a row is idempotent and will not duplicate catalog data.
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const DEFAULT_SOURCE_REPO = "zahduk/guia-do-exilado";
const DEFAULT_PINNED_COMMIT = "35a78c9";
const DEFAULT_LOCAL_SOURCE = process.env.GUIDE_SOURCE_DIR || "E:\\dev2\\guia-do-exilado";

const LOCK_PATH = path.join(REPO_ROOT, "catalog", "guide.lock.json");
const DATA_DIR = path.join(REPO_ROOT, "data", "guide-catalog");
const SERVER_PARSER_DIR = path.join(DATA_DIR, "parser");
const COMPANION_VENDOR_DIR = path.join(REPO_ROOT, "companion", "vendor", "guia");

const DATA_FILES = [
  { src: "LICENSE", dst: "LICENSE" },
  { src: "NOTICE.md", dst: "NOTICE.md" },
  { src: "renderer/public/data/areas.json", dst: "areas.json" },
  { src: "renderer/public/data/guide.json", dst: "guide.json" },
  { src: "renderer/public/data/en/guide.json", dst: "en/guide.json" },
  { src: "renderer/public/data/campaign-bonuses.json", dst: "campaign-bonuses.json" },
  { src: "renderer/public/data/en/campaign-bonuses.json", dst: "en/campaign-bonuses.json" },
  { src: "renderer/public/data/names-pt.json", dst: "names-pt.json" }
];

const SERVER_PARSER_FILES = [
  { src: "renderer/src/parser/item-parser.ts", dst: "item-parser.ts" },
  { src: "renderer/src/parser/item-lang.ts", dst: "item-lang.ts" },
  { src: "main/src/app/item-text.cjs", dst: "item-text.cjs" }
];

const COMPANION_VENDOR_FILES = [
  { src: "LICENSE", dst: "LICENSE", raw: true },
  { src: "NOTICE.md", dst: "NOTICE.md", raw: true },
  { src: "main/src/host-files/log-watcher.cjs", dst: "log-watcher.cjs" },
  { src: "main/src/host-files/poe-paths.cjs", dst: "poe-paths.cjs" },
  { src: "main/src/app/item-text.cjs", dst: "item-text.cjs" },
  { src: "renderer/src/parser/item-parser.ts", dst: "item-parser.ts" },
  { src: "renderer/src/parser/item-lang.ts", dst: "item-lang.ts" },
  { src: "renderer/public/data/names-pt.json", dst: "names-pt.json", raw: true }
];

function parseArgs(argv) {
  const args = {
    source: DEFAULT_LOCAL_SOURCE,
    commit: DEFAULT_PINNED_COMMIT,
    pushSupabase: false,
    skipCompanion: false
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--source" && argv[i + 1]) {
      args.source = argv[++i];
    } else if (token === "--commit" && argv[i + 1]) {
      args.commit = argv[++i];
    } else if (token === "--push-supabase") {
      args.pushSupabase = true;
    } else if (token === "--skip-companion") {
      args.skipCompanion = true;
    }
  }
  return args;
}

function sha256(content) {
  return createHash("sha256").update(content).digest("hex");
}

function ensureDir(filePath) {
  mkdirSync(path.dirname(filePath), { recursive: true });
}

function slugify(input) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function buildAttributionBanner(srcRel, commit) {
  const header = [
    "/*",
    ` * Reused from ${DEFAULT_SOURCE_REPO} (${srcRel}) at commit ${commit}.`,
    " * Copyright (c) 2026 Guia do Exilado contributors (zahduk) — MIT License.",
    " * See LICENSE and NOTICE.md in this directory for full license and upstream credits.",
    " */",
    ""
  ].join("\n");
  return header;
}

function withAttribution(content, srcRel, commit) {
  const normalized = content.replace(/\r\n/g, "\n");
  const banner = buildAttributionBanner(srcRel, commit);
  if (normalized.startsWith("'use strict';\n") || normalized.startsWith('"use strict";\n')) {
    const idx = normalized.indexOf("\n") + 1;
    return normalized.slice(0, idx) + banner + normalized.slice(idx);
  }
  return banner + normalized;
}

async function readSourceFile(sourceDir, relPath, commit) {
  const localPath = path.join(sourceDir, relPath);
  if (existsSync(localPath)) {
    return readFileSync(localPath, "utf8");
  }
  const url = `https://raw.githubusercontent.com/${DEFAULT_SOURCE_REPO}/${commit}/${relPath}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not read ${relPath} from local path (${localPath}) or GitHub (${url}: ${response.status})`);
  }
  return response.text();
}

function readLocalHeadCommit(sourceDir, fallback) {
  try {
    const headPath = path.join(sourceDir, ".git", "HEAD");
    if (!existsSync(headPath)) return fallback;
    const head = readFileSync(headPath, "utf8").trim();
    if (head.startsWith("ref: ")) {
      const refPath = path.join(sourceDir, ".git", head.slice(5).trim());
      if (existsSync(refPath)) {
        const full = readFileSync(refPath, "utf8").trim();
        if (/^[a-f0-9]{7,40}$/i.test(full)) return full.slice(0, 7);
      }
      return fallback;
    }
    if (/^[a-f0-9]{7,40}$/i.test(head)) return head.slice(0, 7);
  } catch {
    // Fallback to pinned commit.
  }
  return fallback;
}

function normalizeAndValidate({ areasRaw, guideRaw, guideEnRaw, bonusesRaw, bonusesEnRaw, namesPtRaw, commit }) {
  const areasJson = JSON.parse(areasRaw);
  const guideJson = JSON.parse(guideRaw);
  const guideEnJson = JSON.parse(guideEnRaw);
  const bonusesJson = JSON.parse(bonusesRaw);
  const bonusesEnJson = JSON.parse(bonusesEnRaw);
  const namesPtJson = JSON.parse(namesPtRaw);

  if (!Array.isArray(areasJson.areas)) {
    throw new Error("Invalid areas.json format: expected { areas: [] }");
  }
  if (!Array.isArray(guideJson.acts)) {
    throw new Error("Invalid guide.json format: expected { acts: [] }");
  }
  if (!Array.isArray(bonusesJson.bonuses)) {
    throw new Error("Invalid campaign-bonuses.json format: expected { bonuses: [] }");
  }

  const ptAreaNames = namesPtJson.areas && typeof namesPtJson.areas === "object" ? namesPtJson.areas : {};

  const areas = [];
  const areaIds = new Set();
  for (const raw of areasJson.areas) {
    if (!raw || typeof raw.id !== "string" || !raw.id.trim() || typeof raw.name !== "string" || !raw.name.trim()) {
      throw new Error(`Invalid area entry in areas.json: ${JSON.stringify(raw)}`);
    }
    const areaId = raw.id.trim();
    if (areaIds.has(areaId)) {
      throw new Error(`Duplicate area id in areas.json: ${areaId}`);
    }
    areaIds.add(areaId);
    const nameEn = raw.name.trim();
    const namePt = typeof ptAreaNames[nameEn] === "string" && ptAreaNames[nameEn].trim() ? ptAreaNames[nameEn].trim() : nameEn;
    areas.push({
      areaId,
      act: typeof raw.act === "number" ? raw.act : null,
      nameEn,
      namePt,
      town: Boolean(raw.town),
      levelMin: typeof raw.levelMin === "number" ? raw.levelMin : null,
      levelMax: typeof raw.levelMax === "number" ? raw.levelMax : null
    });
  }

  if (areas.length < 50) {
    throw new Error(`Area count sanity check failed: got ${areas.length}, expected at least 50`);
  }

  const guideSteps = [];
  const stepIds = new Set();
  let position = 0;

  for (const actEntry of guideJson.acts) {
    if (!actEntry || typeof actEntry.act !== "number" || !Array.isArray(actEntry.steps)) {
      throw new Error(`Invalid act entry in guide.json: ${JSON.stringify(actEntry)}`);
    }
    for (const step of actEntry.steps) {
      if (!step || typeof step.id !== "string" || typeof step.area !== "string") {
        throw new Error(`Invalid step entry in guide.json: ${JSON.stringify(step)}`);
      }
      const stepId = step.id.trim();
      if (stepIds.has(stepId)) {
        throw new Error(`Duplicate step id in guide.json: ${stepId}`);
      }
      stepIds.add(stepId);
      const areaId = step.area.trim();
      if (!areaIds.has(areaId)) {
        throw new Error(`Guide step ${stepId} references unknown area "${areaId}"`);
      }
      const targetAreaId = typeof step.target === "string" && step.target.trim() ? step.target.trim() : null;
      if (targetAreaId && !areaIds.has(targetAreaId)) {
        throw new Error(`Guide step ${stepId} references unknown target area "${targetAreaId}"`);
      }

      const en = guideEnJson[stepId] && typeof guideEnJson[stepId] === "object" ? guideEnJson[stepId] : {};
      position += 1;
      guideSteps.push({
        stepId,
        act: actEntry.act,
        position,
        areaId,
        kind: typeof step.kind === "string" ? step.kind : null,
        titlePt: typeof step.title === "string" ? step.title : null,
        titleEn: typeof en.title === "string" ? en.title : null,
        targetAreaId,
        notes: {
          pt: Array.isArray(step.notes) ? step.notes.filter((n) => typeof n === "string") : [],
          en: Array.isArray(en.notes) ? en.notes.filter((n) => typeof n === "string") : []
        },
        rewards: Array.isArray(step.rewards) ? step.rewards : [],
        optionals: Array.isArray(step.optionals) ? step.optionals : []
      });
    }
  }

  if (guideSteps.length < 50) {
    throw new Error(`Guide step count sanity check failed: got ${guideSteps.length}, expected at least 50`);
  }

  const bonuses = [];
  const bonusIds = new Set();
  const enBonusList = Array.isArray(bonusesEnJson) ? bonusesEnJson : [];

  bonusesJson.bonuses.forEach((bonus, index) => {
    if (!bonus || typeof bonus.area !== "string" || typeof bonus.title !== "string") {
      throw new Error(`Invalid bonus entry in campaign-bonuses.json: ${JSON.stringify(bonus)}`);
    }
    const areaId = bonus.area.trim();
    if (!areaIds.has(areaId)) {
      throw new Error(`Campaign bonus "${bonus.title}" references unknown area "${areaId}"`);
    }
    const baseId = `a${bonus.act ?? 0}-${areaId}-${slugify(bonus.title)}`;
    let bonusId = baseId;
    let suffix = 2;
    while (bonusIds.has(bonusId)) {
      bonusId = `${baseId}-${suffix++}`;
    }
    bonusIds.add(bonusId);

    const enBonus = enBonusList[index] && typeof enBonusList[index] === "object" ? enBonusList[index] : {};
    bonuses.push({
      bonusId,
      act: typeof bonus.act === "number" ? bonus.act : null,
      areaId,
      category: typeof bonus.cat === "string" ? bonus.cat : null,
      title: bonus.title,
      titleEn: typeof enBonus.title === "string" ? enBonus.title : bonus.title,
      how: typeof bonus.how === "string" ? bonus.how : null,
      howEn: typeof enBonus.how === "string" ? enBonus.how : null,
      value: typeof bonus.value === "number" ? bonus.value : null,
      where: typeof bonus.where === "string" ? bonus.where : null,
      options: Array.isArray(bonus.options) ? bonus.options : undefined
    });
  });

  if (bonuses.length < 15) {
    throw new Error(`Campaign bonus count sanity check failed: got ${bonuses.length}, expected at least 15`);
  }

  const payload = {
    sourceRepo: DEFAULT_SOURCE_REPO,
    sourceCommit: commit,
    counts: {
      areas: areas.length,
      guideSteps: guideSteps.length,
      bonuses: bonuses.length
    },
    areas,
    guideSteps,
    bonuses
  };

  return payload;
}

async function pushToSupabase(normalized) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error("--push-supabase requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  }

  const { createClient } = await import("@supabase/supabase-js");
  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  const { data: existing, error: lookupError } = await supabase
    .from("catalog_versions")
    .select("id, is_active")
    .eq("source_repo", normalized.sourceRepo)
    .eq("source_commit", normalized.sourceCommit)
    .maybeSingle();

  if (lookupError) throw lookupError;

  let versionId = existing?.id ?? null;
  if (!versionId) {
    const { data: created, error: createError } = await supabase
      .from("catalog_versions")
      .insert({
        source_repo: normalized.sourceRepo,
        source_commit: normalized.sourceCommit,
        is_active: false
      })
      .select("id")
      .single();
    if (createError || !created) throw createError ?? new Error("Failed to insert catalog_versions row");
    versionId = created.id;
  }

  const areaRows = normalized.areas.map((a) => ({
    version_id: versionId,
    area_id: a.areaId,
    act: a.act,
    name_en: a.nameEn,
    name_pt: a.namePt,
    town: a.town,
    level_min: a.levelMin,
    level_max: a.levelMax
  }));
  const { error: areasError } = await supabase
    .from("catalog_areas")
    .upsert(areaRows, { onConflict: "version_id,area_id" });
  if (areasError) throw areasError;

  const stepRows = normalized.guideSteps.map((s) => ({
    version_id: versionId,
    step_id: s.stepId,
    act: s.act,
    position: s.position,
    area_id: s.areaId,
    kind: s.kind,
    title_pt: s.titlePt,
    title_en: s.titleEn,
    target_area_id: s.targetAreaId,
    notes: s.notes,
    rewards: s.rewards
  }));
  const { error: stepsError } = await supabase
    .from("catalog_guide_steps")
    .upsert(stepRows, { onConflict: "version_id,step_id" });
  if (stepsError) throw stepsError;

  const bonusRows = normalized.bonuses.map((b) => ({
    version_id: versionId,
    bonus_id: b.bonusId,
    act: b.act,
    area_id: b.areaId,
    category: b.category,
    title: b.title,
    how: b.how,
    value: b.value
  }));
  const { error: bonusesError } = await supabase
    .from("catalog_bonuses")
    .upsert(bonusRows, { onConflict: "version_id,bonus_id" });
  if (bonusesError) throw bonusesError;

  // Activate the new version only after all catalog tables succeeded.
  // Older versions remain stored so operators can roll back by flipping is_active.
  const { error: deactivateError } = await supabase
    .from("catalog_versions")
    .update({ is_active: false })
    .neq("id", versionId);
  if (deactivateError) throw deactivateError;

  const { error: activateError } = await supabase
    .from("catalog_versions")
    .update({ is_active: true })
    .eq("id", versionId);
  if (activateError) throw activateError;

  return { versionId, reusedExisting: Boolean(existing) };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const commit = readLocalHeadCommit(args.source, args.commit);

  const rawByDst = {};
  const fileHashes = {};

  for (const entry of DATA_FILES) {
    const content = (await readSourceFile(args.source, entry.src, commit)).replace(/\r\n/g, "\n");
    const targetPath = path.join(DATA_DIR, entry.dst);
    ensureDir(targetPath);
    writeFileSync(targetPath, content, "utf8");
    rawByDst[entry.dst] = content;
    fileHashes[`data/guide-catalog/${entry.dst}`] = sha256(content);
  }

  for (const entry of SERVER_PARSER_FILES) {
    const raw = await readSourceFile(args.source, entry.src, commit);
    const content = withAttribution(raw, entry.src, commit);
    const targetPath = path.join(SERVER_PARSER_DIR, entry.dst);
    ensureDir(targetPath);
    writeFileSync(targetPath, content, "utf8");
    fileHashes[`data/guide-catalog/parser/${entry.dst}`] = sha256(content);
  }

  if (!args.skipCompanion) {
    for (const entry of COMPANION_VENDOR_FILES) {
      const raw = await readSourceFile(args.source, entry.src, commit);
      const content = entry.raw ? raw.replace(/\r\n/g, "\n") : withAttribution(raw, entry.src, commit);
      const targetPath = path.join(COMPANION_VENDOR_DIR, entry.dst);
      ensureDir(targetPath);
      writeFileSync(targetPath, content, "utf8");
      fileHashes[`companion/vendor/guia/${entry.dst}`] = sha256(content);
    }
  }

  const normalized = normalizeAndValidate({
    areasRaw: rawByDst["areas.json"],
    guideRaw: rawByDst["guide.json"],
    guideEnRaw: rawByDst["en/guide.json"],
    bonusesRaw: rawByDst["campaign-bonuses.json"],
    bonusesEnRaw: rawByDst["en/campaign-bonuses.json"],
    namesPtRaw: rawByDst["names-pt.json"],
    commit
  });

  const normalizedText = `${JSON.stringify(normalized, null, 2)}\n`;
  const normalizedPath = path.join(DATA_DIR, "normalized.json");
  ensureDir(normalizedPath);
  writeFileSync(normalizedPath, normalizedText, "utf8");
  const contentHash = sha256(normalizedText);
  fileHashes["data/guide-catalog/normalized.json"] = contentHash;

  if (!args.skipCompanion) {
    const areasSeedText = `${JSON.stringify(
      {
        catalogVersion: normalized.sourceCommit,
        areas: normalized.areas
      },
      null,
      2
    )}\n`;
    const areasSeedPath = path.join(COMPANION_VENDOR_DIR, "areas-seed.json");
    ensureDir(areasSeedPath);
    writeFileSync(areasSeedPath, areasSeedText, "utf8");
    fileHashes["companion/vendor/guia/areas-seed.json"] = sha256(areasSeedText);

    const namesPtObj = JSON.parse(rawByDst["names-pt.json"]);
    const skillsMap = new Map();
    for (const [key, ptVal] of Object.entries(namesPtObj.bases ?? {})) {
      if (key.startsWith("/pt/") && typeof ptVal === "string" && ptVal.trim()) {
        const en = key.slice(4).trim();
        if (en && !skillsMap.has(en.toLowerCase())) {
          skillsMap.set(en.toLowerCase(), { en, pt: ptVal.trim() });
        }
      }
    }
    const skillsSeedText = `${JSON.stringify(
      {
        catalogVersion: normalized.sourceCommit,
        skills: [...skillsMap.values()].sort((a, b) => a.en.localeCompare(b.en))
      },
      null,
      2
    )}\n`;
    const skillsSeedPath = path.join(COMPANION_VENDOR_DIR, "skills-seed.json");
    ensureDir(skillsSeedPath);
    writeFileSync(skillsSeedPath, skillsSeedText, "utf8");
    fileHashes["companion/vendor/guia/skills-seed.json"] = sha256(skillsSeedText);
  }

  const lock = {
    sourceRepo: DEFAULT_SOURCE_REPO,
    sourceCommit: commit,
    license: "MIT",
    attribution: "Guia do Exilado contributors (zahduk) — see data/guide-catalog/LICENSE and NOTICE.md",
    contentHash,
    counts: normalized.counts,
    files: Object.fromEntries(Object.entries(fileHashes).sort(([a], [b]) => a.localeCompare(b)))
  };

  ensureDir(LOCK_PATH);
  writeFileSync(LOCK_PATH, `${JSON.stringify(lock, null, 2)}\n`, "utf8");

  console.log(
    `Synced catalog from ${DEFAULT_SOURCE_REPO}@${commit}: ${normalized.counts.areas} areas, ${normalized.counts.guideSteps} steps, ${normalized.counts.bonuses} bonuses.`
  );
  console.log(`Content hash: ${contentHash}`);

  if (args.pushSupabase) {
    const res = await pushToSupabase(normalized);
    console.log(
      `Supabase catalog_versions ${res.reusedExisting ? "updated" : "created"} and activated: ${res.versionId}`
    );
  }
}

main().catch((err) => {
  console.error("sync-guide-catalog failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
