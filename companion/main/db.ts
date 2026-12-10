import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { isEndgameMap } from "./session-tracker";
import type {
  CompanionAreaInfo,
  CompanionCharacter,
  CompanionCopiedItem,
  CompanionSettings,
  CompanionSlot,
  CreateOrUpdateCharacterInput,
  ImportedDotBuild,
  SavedBuildSummary
} from "../shared/types";

export type OutboxRow = {
  opId: string;
  entity: "character" | "gear" | "area_event" | "state" | "bonus";
  entityId: string;
  op: "upsert" | "delete" | "append";
  payload: Record<string, unknown>;
  baseRevision: number | null;
  createdAt: string;
  attempts: number;
  lastError: string | null;
};

export type CachedArea = {
  areaId: string;
  act: number | null;
  nameEn: string;
  namePt: string | null;
  town?: boolean;
  levelMin?: number | null;
  levelMax?: number | null;
};

const DEFAULT_SETTINGS: CompanionSettings = {
  apiBaseUrl: "https://luminarchai.vercel.app",
  gggPublicClientId: "",
  clientLogPath: null,
  gameLang: "auto",
  homeChartsMode: "auto",
  sendAreaHistory: true,
  sendDeaths: true,
  minimizeToTray: true,
  soundEnabled: true,
  overlayEnabled: true,
  overlayMapTimer: true,
  overlayRegexShortcut: true,
  overlayItemTip: true,
  overlayCapsLockShortcut: false,
  overlayOpacity: 0.92,
  overlayScale: 1,
  overlayLocked: true,
  overlayHudAnchor: "top-center",
  overlayHudPos: null
};

const SCHEMA_SQL = `
pragma journal_mode = WAL;
pragma foreign_keys = ON;

create table if not exists meta (
  key text primary key,
  value text
);

create table if not exists characters (
  id text primary key,
  name text not null,
  class text,
  ascendancy text,
  level integer,
  main_skill text,
  support_gems text,
  league text,
  is_active integer not null default 0,
  revision integer not null default 1,
  updated_at text not null,
  deleted_at text
);

create table if not exists character_builds (
  character_id text primary key references characters(id) on delete cascade,
  build_json text not null
);

create table if not exists saved_builds (
  id text primary key,
  name text not null,
  class_name text,
  ascendancy text,
  level integer,
  main_skill text,
  source text not null default 'created',
  build_json text not null,
  created_at text not null,
  updated_at text not null
);

create table if not exists gear (
  id text primary key,
  character_id text not null references characters(id),
  slot text not null,
  raw_text text not null,
  game_lang text,
  parsed text not null,
  ggg_item text,
  revision integer not null default 1,
  updated_at text not null,
  deleted_at text,
  unique (character_id, slot)
);

create table if not exists area_events (
  id text primary key,
  area_id text not null,
  area_level integer,
  event_type text not null,
  character_name text,
  occurred_at text not null,
  sent integer not null default 0
);

create table if not exists current_state (
  id integer primary key check (id = 1),
  area_id text,
  area_level integer,
  active_character_id text,
  updated_at text
);

create table if not exists bonus_progress (
  bonus_id text primary key,
  done integer not null default 0,
  updated_at text not null
);

create table if not exists outbox (
  op_id text primary key,
  entity text not null,
  entity_id text not null,
  op text not null,
  payload text not null,
  base_revision integer,
  created_at text not null,
  attempts integer not null default 0,
  last_error text
);

create table if not exists catalog_cache (
  kind text not null,
  id text not null,
  payload text not null,
  catalog_version text not null,
  primary key (kind, id)
);
`;

export class CompanionDatabase {
  private db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") {
      mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec(SCHEMA_SQL);
  }

  close() {
    this.db.close();
  }

  private runInTransaction<T>(fn: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  getMeta(key: string): string | null {
    const row = this.db.prepare("select value from meta where key = ?").get(key) as
      | { value: string | null }
      | undefined;
    return row?.value ?? null;
  }

  setMeta(key: string, value: string | null) {
    if (value === null) {
      this.db.prepare("delete from meta where key = ?").run(key);
      return;
    }
    this.db
      .prepare("insert into meta (key, value) values (?, ?) on conflict(key) do update set value = excluded.value")
      .run(key, value);
  }

  getCharacterBuild(characterId: string): ImportedDotBuild | null {
    const row = this.db.prepare("select build_json from character_builds where character_id = ?")
      .get(characterId) as { build_json: string } | undefined;
    return this.readBuild(row?.build_json);
  }

  setCharacterBuild(characterId: string, build: ImportedDotBuild | null): boolean {
    if (!this.db.prepare("select 1 from characters where id = ? and deleted_at is null").get(characterId)) return false;
    if (build) {
      this.db.prepare("insert into character_builds (character_id, build_json) values (?, ?) on conflict(character_id) do update set build_json = excluded.build_json")
        .run(characterId, JSON.stringify(build));
    } else {
      this.db.prepare("delete from character_builds where character_id = ?").run(characterId);
    }
    return true;
  }

  private readBuild(value: string | null | undefined): ImportedDotBuild | null {
    if (!value) return null;
    try {
      const build = JSON.parse(value) as ImportedDotBuild | null;
      return build && typeof build.name === "string" && build.targetSlots && typeof build.targetSlots === "object"
        ? build : null;
    } catch {
      return null;
    }
  }

  hasUnassignedBuild(): boolean {
    return Boolean(this.readBuild(this.getMeta("imported_build")));
  }

  assignUnassignedBuild(characterId: string): boolean {
    return this.runInTransaction(() => {
      const build = this.readBuild(this.getMeta("imported_build"));
      if (!build || this.getCharacterBuild(characterId) || !this.setCharacterBuild(characterId, build)) return false;
      this.setMeta("imported_build", null);
      return true;
    });
  }

  saveBuildToLibrary(build: ImportedDotBuild): SavedBuildSummary {
    const now = new Date().toISOString();
    const id = build.id?.trim() || randomUUID();
    const normalized: ImportedDotBuild = {
      ...build,
      id,
      source: build.source ?? "created",
      updatedAt: now
    };
    const existing = this.db
      .prepare("select created_at from saved_builds where id = ?")
      .get(id) as { created_at: string } | undefined;
    const createdAt = existing?.created_at ?? build.importedAt ?? now;

    this.db
      .prepare(
        `insert into saved_builds (id, name, class_name, ascendancy, level, main_skill, source, build_json, created_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         on conflict(id) do update set
           name = excluded.name,
           class_name = excluded.class_name,
           ascendancy = excluded.ascendancy,
           level = excluded.level,
           main_skill = excluded.main_skill,
           source = excluded.source,
           build_json = excluded.build_json,
           updated_at = excluded.updated_at`
      )
      .run(
        id,
        normalized.name || "Build sem nome",
        normalized.className ?? null,
        normalized.ascendancy ?? null,
        typeof normalized.level === "number" ? normalized.level : null,
        normalized.mainSkill ?? null,
        normalized.source ?? "created",
        JSON.stringify(normalized),
        createdAt,
        now
      );

    return this.toSavedBuildSummary(normalized, id, createdAt, now);
  }

  listSavedBuilds(): SavedBuildSummary[] {
    const rows = this.db
      .prepare(
        `select id, build_json, created_at, updated_at
         from saved_builds
         order by updated_at desc`
      )
      .all() as Array<{ id: string; build_json: string; created_at: string; updated_at: string }>;

    const out: SavedBuildSummary[] = [];
    for (const row of rows) {
      const build = this.readBuild(row.build_json);
      if (!build) continue;
      out.push(this.toSavedBuildSummary(build, row.id, row.created_at, row.updated_at));
    }
    return out;
  }

  getSavedBuild(buildId: string): ImportedDotBuild | null {
    const row = this.db
      .prepare("select build_json from saved_builds where id = ?")
      .get(buildId) as { build_json: string } | undefined;
    return this.readBuild(row?.build_json);
  }

  duplicateSavedBuild(buildId: string): SavedBuildSummary | null {
    const existing = this.getSavedBuild(buildId);
    if (!existing) return null;
    const now = new Date().toISOString();
    const copy: ImportedDotBuild = {
      ...existing,
      id: randomUUID(),
      name: `${existing.name} (cópia)`,
      source: "created",
      importedAt: now,
      updatedAt: now
    };
    return this.saveBuildToLibrary(copy);
  }

  deleteSavedBuild(buildId: string): boolean {
    const res = this.db.prepare("delete from saved_builds where id = ?").run(buildId);
    return Number(res.changes ?? 0) > 0;
  }

  private toSavedBuildSummary(
    build: ImportedDotBuild,
    id: string,
    createdAt: string,
    updatedAt: string
  ): SavedBuildSummary {
    const activeSpecIndex = build.activePassiveSpec ?? 0;
    const spec = build.passiveSpecs?.[activeSpecIndex] ?? build.passiveSpecs?.[0];
    return {
      id,
      name: build.name || "Build sem nome",
      className: build.className ?? null,
      ascendancy: build.ascendancy ?? null,
      level: typeof build.level === "number" ? build.level : null,
      mainSkill: build.mainSkill ?? null,
      source: build.source === "created" ? "created" : "imported",
      slotCount: Object.values(build.targetSlots ?? {}).filter(Boolean).length,
      passiveCount: spec?.nodes?.length ?? 0,
      createdAt,
      updatedAt
    };
  }

  getSettings(): CompanionSettings {
    const raw = this.getMeta("settings");
    if (!raw) return { ...DEFAULT_SETTINGS };
    try {
      const parsed = JSON.parse(raw) as Partial<CompanionSettings>;
      return { ...DEFAULT_SETTINGS, ...parsed };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  updateSettings(patch: Partial<CompanionSettings>): CompanionSettings {
    const next = { ...this.getSettings(), ...patch };
    this.setMeta("settings", JSON.stringify(next));
    return next;
  }

  seedAreasIfEmpty(catalogVersion: string, areas: CachedArea[]) {
    const currentVersion = this.getMeta("catalog_version");
    const countRow = this.db
      .prepare("select count(*) as cnt from catalog_cache where kind = 'areas'")
      .get() as { cnt: number };
    if (countRow.cnt > 0 && currentVersion) return;
    this.replaceCachedAreas(catalogVersion, areas);
  }

  replaceCachedAreas(catalogVersion: string, areas: CachedArea[]) {
    this.runInTransaction(() => {
      this.db.prepare("delete from catalog_cache where kind = 'areas'").run();
      const stmt = this.db.prepare(
        "insert into catalog_cache (kind, id, payload, catalog_version) values ('areas', ?, ?, ?)"
      );
      for (const area of areas) {
        stmt.run(area.areaId, JSON.stringify(area), catalogVersion);
      }
      this.setMeta("catalog_version", catalogVersion);
    });
  }

  getCachedArea(areaId: string): CachedArea | null {
    const row = this.db
      .prepare("select payload from catalog_cache where kind = 'areas' and id = ?")
      .get(areaId) as { payload: string } | undefined;
    if (!row) return null;
    try {
      return JSON.parse(row.payload) as CachedArea;
    } catch {
      return null;
    }
  }

  recordAreaEvent(input: {
    areaId: string;
    areaLevel: number | null;
    eventType: "area" | "level" | "death" | "login";
    characterName?: string | null;
    occurredAt?: string;
    enqueueSync?: boolean;
  }): { eventId: string; opId: string | null } {
    const eventId = randomUUID();
    const occurredAt = input.occurredAt ?? new Date().toISOString();
    const shouldEnqueue = input.enqueueSync !== false;

    return this.runInTransaction(() => {
      this.db
        .prepare(
          `insert into area_events (id, area_id, area_level, event_type, character_name, occurred_at, sent)
           values (?, ?, ?, ?, ?, ?, 0)`
        )
        .run(
          eventId,
          input.areaId,
          input.areaLevel,
          input.eventType,
          input.characterName ?? null,
          occurredAt
        );

      if (input.eventType === "area" && input.areaId) {
        this.db
          .prepare(
            `insert into current_state (id, area_id, area_level, active_character_id, updated_at)
             values (1, ?, ?, (select active_character_id from current_state where id = 1), ?)
             on conflict(id) do update set
               area_id = excluded.area_id,
               area_level = excluded.area_level,
               updated_at = excluded.updated_at`
          )
          .run(input.areaId, input.areaLevel, occurredAt);
      }

      let opId: string | null = null;
      if (shouldEnqueue) {
        opId = randomUUID();
        this.db
          .prepare(
            `insert into outbox (op_id, entity, entity_id, op, payload, base_revision, created_at)
             values (?, 'area_event', ?, 'append', ?, null, ?)`
          )
          .run(
            opId,
            eventId,
            JSON.stringify({
              id: eventId,
              areaId: input.areaId,
              areaLevel: input.areaLevel,
              eventType: input.eventType,
              characterName: input.characterName ?? null,
              occurredAt
            }),
            occurredAt
          );
      }

      return { eventId, opId };
    });
  }

  recordStateOnly(input: {
    areaId: string;
    areaLevel: number | null;
    observedAt?: string;
  }): { opId: string } {
    const observedAt = input.observedAt ?? new Date().toISOString();
    const opId = randomUUID();
    return this.runInTransaction(() => {
      this.db
        .prepare(
          `insert into current_state (id, area_id, area_level, active_character_id, updated_at)
           values (1, ?, ?, (select active_character_id from current_state where id = 1), ?)
           on conflict(id) do update set
             area_id = excluded.area_id,
             area_level = excluded.area_level,
             updated_at = excluded.updated_at`
        )
        .run(input.areaId, input.areaLevel, observedAt);

      this.db
        .prepare(
          `insert into outbox (op_id, entity, entity_id, op, payload, base_revision, created_at)
           values (?, 'state', '1', 'upsert', ?, null, ?)`
        )
        .run(
          opId,
          JSON.stringify({
            areaId: input.areaId,
            areaLevel: input.areaLevel,
            observedAt
          }),
          observedAt
        );
      return { opId };
    });
  }

  hasVisitedEndgame(): boolean {
    if (this.getMeta("visited_endgame") === "1") return true;
    // Only reuse evidence already stored locally.
    const rows = this.db.prepare(
      "select area_id from area_events where event_type = 'area' and area_id like 'map%' union select area_id from current_state where area_id like 'map%'"
    ).iterate() as Iterable<{ area_id: string }>;
    for (const { area_id: areaId } of rows) {
      const area = this.getCachedArea(areaId);
      if (isEndgameMap({ areaId, nameEn: area?.nameEn ?? areaId, act: area?.act ?? null, town: area?.town })) {
        this.markEndgameVisited();
        return true;
      }
    }
    return false;
  }

  markEndgameVisited() {
    this.setMeta("visited_endgame", "1");
  }

  getLastArea(): CompanionAreaInfo | null {
    const row = this.db
      .prepare("select area_id, area_level, updated_at from current_state where id = 1")
      .get() as { area_id: string | null; area_level: number | null; updated_at: string | null } | undefined;
    if (!row?.area_id || !row.updated_at) return null;
    const cached = this.getCachedArea(row.area_id);
    return {
      areaId: row.area_id,
      nameEn: cached?.nameEn ?? row.area_id,
      namePt: cached?.namePt ?? cached?.nameEn ?? row.area_id,
      act: cached?.act ?? null,
      areaLevel: row.area_level,
      observedAt: row.updated_at
    };
  }

  listCharacters(): CompanionCharacter[] {
    const rows = this.db
      .prepare(
        `select id, name, class, ascendancy, level, main_skill, support_gems, league, is_active, revision, updated_at, deleted_at
         from characters
         where deleted_at is null
         order by is_active desc, updated_at desc`
      )
      .all() as Array<Record<string, unknown>>;

    return rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      class: (row.class as string | null) ?? null,
      ascendancy: (row.ascendancy as string | null) ?? null,
      level: typeof row.level === "number" ? row.level : null,
      mainSkill: (row.main_skill as string | null) ?? null,
      supportGems: parseJsonArray(row.support_gems),
      league: (row.league as string | null) ?? null,
      isActive: Boolean(row.is_active),
      revision: Number(row.revision ?? 1),
      updatedAt: String(row.updated_at),
      deletedAt: (row.deleted_at as string | null) ?? null
    }));
  }

  getActiveCharacter(): CompanionCharacter | null {
    return this.listCharacters().find((c) => c.isActive) ?? null;
  }

  upsertCharacter(input: CreateOrUpdateCharacterInput): CompanionCharacter {
    return this.runInTransaction(() => this.writeCharacter(input));
  }

  private writeCharacter(input: CreateOrUpdateCharacterInput): CompanionCharacter {
    const now = new Date().toISOString();
    const id = input.id ?? randomUUID();

    const existing = this.db
      .prepare("select * from characters where id = ?")
      .get(id) as Record<string, unknown> | undefined;

    const isActive = input.isActive !== undefined ? input.isActive : true;
    if (isActive) {
      this.db.prepare("update characters set is_active = 0 where id != ? and is_active = 1").run(id);
    }

    const baseRevision = existing ? Number(existing.revision ?? 1) : 0;
    const nextRevision = baseRevision + 1;
    const record: CompanionCharacter = {
      id,
      name: input.name.trim(),
      class: input.class !== undefined ? input.class : (existing?.class as string | null) ?? null,
      ascendancy:
        input.ascendancy !== undefined ? input.ascendancy : (existing?.ascendancy as string | null) ?? null,
      level: input.level !== undefined ? input.level : (existing?.level as number | null) ?? null,
      mainSkill:
        input.mainSkill !== undefined ? input.mainSkill : (existing?.main_skill as string | null) ?? null,
      supportGems: parseJsonArray(existing?.support_gems),
      league: input.league !== undefined ? input.league : (existing?.league as string | null) ?? "Standard",
      isActive,
      revision: nextRevision,
      updatedAt: now,
      deletedAt: null
    };

    this.db
      .prepare(
        `insert into characters (id, name, class, ascendancy, level, main_skill, support_gems, league, is_active, revision, updated_at, deleted_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, null)
         on conflict(id) do update set
           name = excluded.name,
           class = excluded.class,
           ascendancy = excluded.ascendancy,
           level = excluded.level,
           main_skill = excluded.main_skill,
           support_gems = excluded.support_gems,
           league = excluded.league,
           is_active = excluded.is_active,
           revision = excluded.revision,
           updated_at = excluded.updated_at,
           deleted_at = null`
      )
      .run(
        record.id,
        record.name,
        record.class,
        record.ascendancy,
        record.level,
        record.mainSkill,
        JSON.stringify(record.supportGems),
        record.league,
        record.isActive ? 1 : 0,
        record.revision,
        record.updatedAt
      );

    if (record.isActive) {
      this.db
        .prepare(
          `insert into current_state (id, area_id, area_level, active_character_id, updated_at)
           values (1, (select area_id from current_state where id = 1), (select area_level from current_state where id = 1), ?, ?)
           on conflict(id) do update set
             active_character_id = excluded.active_character_id`
        )
        .run(record.id, now);
    }

    this.db
      .prepare(
        `insert into outbox (op_id, entity, entity_id, op, payload, base_revision, created_at)
         values (?, 'character', ?, 'upsert', ?, ?, ?)`
      )
      .run(
        randomUUID(),
        record.id,
        JSON.stringify({
          id: record.id,
          name: record.name,
          class: record.class,
          ascendancy: record.ascendancy,
          level: record.level,
          mainSkill: record.mainSkill,
          supportGems: record.supportGems,
          league: record.league,
          isActive: record.isActive,
          updatedAt: record.updatedAt
        }),
        baseRevision,
        now
      );

    return record;
  }

  deleteCharacter(characterId: string): boolean {
    return this.runInTransaction(() => {
      const character = this.listCharacters().find((entry) => entry.id === characterId);
      if (!character) return false;

      const now = new Date().toISOString();
      this.db.prepare(
        "update characters set deleted_at = ?, updated_at = ?, revision = ?, is_active = 0 where id = ?"
      ).run(now, now, character.revision + 1, characterId);
      this.db.prepare(
        `insert into outbox (op_id, entity, entity_id, op, payload, base_revision, created_at)
         values (?, 'character', ?, 'delete', ?, ?, ?)`
      ).run(randomUUID(), characterId, JSON.stringify({ id: characterId, updatedAt: now }), character.revision, now);

      if (character.isActive) {
        const remaining = this.listCharacters();
        const replacement = remaining.find((entry) => entry.isActive) ?? remaining[0];
        if (replacement) this.writeCharacter({ id: replacement.id, name: replacement.name, isActive: true });
        else this.db.prepare("update current_state set active_character_id = null where id = 1").run();
      }

      return true;
    });
  }

  setActiveCharacter(characterId: string): CompanionCharacter | null {
    const existing = this.listCharacters().find((c) => c.id === characterId);
    if (!existing) return null;
    return this.upsertCharacter({
      id: existing.id,
      name: existing.name,
      class: existing.class,
      ascendancy: existing.ascendancy,
      level: existing.level,
      mainSkill: existing.mainSkill,
      league: existing.league,
      isActive: true
    });
  }

  saveGearSlot(input: {
    characterId: string;
    slot: CompanionSlot;
    item: CompanionCopiedItem;
  }): { gearId: string } {
    const now = new Date().toISOString();
    return this.runInTransaction(() => {
      const existing = this.db
        .prepare("select id, revision from gear where character_id = ? and slot = ?")
        .get(input.characterId, input.slot) as { id: string; revision: number } | undefined;

      const gearId = existing?.id ?? randomUUID();
      const baseRevision = existing?.revision ?? 0;
      const nextRevision = baseRevision + 1;
      const gggWithSlot = {
        ...input.item.gggItem,
        id: gearId,
        inventoryId: input.slot
      };

      this.db
        .prepare(
          `insert into gear (id, character_id, slot, raw_text, game_lang, parsed, ggg_item, revision, updated_at, deleted_at)
           values (?, ?, ?, ?, ?, ?, ?, ?, ?, null)
           on conflict(character_id, slot) do update set
             raw_text = excluded.raw_text,
             game_lang = excluded.game_lang,
             parsed = excluded.parsed,
             ggg_item = excluded.ggg_item,
             revision = excluded.revision,
             updated_at = excluded.updated_at,
             deleted_at = null`
        )
        .run(
          gearId,
          input.characterId,
          input.slot,
          input.item.rawText,
          input.item.gameLang,
          JSON.stringify(input.item.parsed),
          JSON.stringify(gggWithSlot),
          nextRevision,
          now
        );

      this.db
        .prepare(
          `insert into outbox (op_id, entity, entity_id, op, payload, base_revision, created_at)
           values (?, 'gear', ?, 'upsert', ?, ?, ?)`
        )
        .run(
          randomUUID(),
          gearId,
          JSON.stringify({
            id: gearId,
            characterId: input.characterId,
            slot: input.slot,
            rawText: input.item.rawText,
            gameLang: input.item.gameLang,
            parsed: input.item.parsed,
            gggItem: gggWithSlot,
            updatedAt: now
          }),
          baseRevision,
          now
        );

      return { gearId };
    });
  }

  listGearForCharacter(characterId: string): Array<{
    id: string;
    characterId: string;
    slot: CompanionSlot;
    rawText: string;
    gameLang: "en" | "pt";
    updatedAt: string;
  }> {
    const rows = this.db
      .prepare(
        `select id, character_id, slot, raw_text, game_lang, updated_at
         from gear
         where character_id = ? and deleted_at is null`
      )
      .all(characterId) as Array<Record<string, unknown>>;

    return rows.map((row) => ({
      id: String(row.id),
      characterId: String(row.character_id),
      slot: String(row.slot) as CompanionSlot,
      rawText: String(row.raw_text ?? ""),
      gameLang: row.game_lang === "pt" ? "pt" : "en",
      updatedAt: String(row.updated_at ?? "")
    }));
  }

  deleteGearSlot(input: { characterId: string; slot: CompanionSlot }): { deleted: boolean } {
    const now = new Date().toISOString();
    return this.runInTransaction(() => {
      const existing = this.db
        .prepare("select id, revision from gear where character_id = ? and slot = ? and deleted_at is null")
        .get(input.characterId, input.slot) as { id: string; revision: number } | undefined;

      if (!existing) return { deleted: false };

      const baseRevision = Number(existing.revision ?? 1);
      const nextRevision = baseRevision + 1;

      this.db
        .prepare("update gear set deleted_at = ?, revision = ?, updated_at = ? where id = ?")
        .run(now, nextRevision, now, existing.id);

      this.db
        .prepare(
          `insert into outbox (op_id, entity, entity_id, op, payload, base_revision, created_at)
           values (?, 'gear', ?, 'delete', ?, ?, ?)`
        )
        .run(
          randomUUID(),
          existing.id,
          JSON.stringify({
            id: existing.id,
            characterId: input.characterId,
            slot: input.slot,
            updatedAt: now
          }),
          baseRevision,
          now
        );

      return { deleted: true };
    });
  }

  getOutboxBatch(limit = 100): OutboxRow[] {
    const rows = this.db
      .prepare(
        `select op_id, entity, entity_id, op, payload, base_revision, created_at, attempts, last_error
         from outbox
         order by created_at asc, rowid asc
         limit ?`
      )
      .all(limit) as Array<Record<string, unknown>>;

    return rows.map((row) => ({
      opId: String(row.op_id),
      entity: row.entity as OutboxRow["entity"],
      entityId: String(row.entity_id),
      op: row.op as OutboxRow["op"],
      payload: JSON.parse(String(row.payload)) as Record<string, unknown>,
      baseRevision: typeof row.base_revision === "number" ? row.base_revision : null,
      createdAt: String(row.created_at),
      attempts: Number(row.attempts ?? 0),
      lastError: (row.last_error as string | null) ?? null
    }));
  }

  countOutbox(): number {
    const row = this.db.prepare("select count(*) as cnt from outbox").get() as { cnt: number };
    return Number(row.cnt ?? 0);
  }

  removeOutboxOps(opIds: string[]) {
    if (!opIds.length) return;
    this.runInTransaction(() => {
      const del = this.db.prepare("delete from outbox where op_id = ?");
      const markSent = this.db.prepare("update area_events set sent = 1 where id = ?");
      const findEntity = this.db.prepare("select entity, entity_id from outbox where op_id = ?");
      for (const opId of opIds) {
        const meta = findEntity.get(opId) as { entity: string; entity_id: string } | undefined;
        if (meta?.entity === "area_event") {
          markSent.run(meta.entity_id);
        }
        del.run(opId);
      }
    });
  }

  markOutboxFailure(opIds: string[], errorMessage: string) {
    if (!opIds.length) return;
    this.runInTransaction(() => {
      const stmt = this.db.prepare(
        "update outbox set attempts = attempts + 1, last_error = ? where op_id = ?"
      );
      for (const opId of opIds) {
        stmt.run(errorMessage, opId);
      }
    });
  }

  applyServerCharacter(serverChar: Record<string, unknown>) {
    const id = String(serverChar.id ?? "");
    if (!id) return;
    this.db
      .prepare(
        `insert into characters (id, name, class, ascendancy, level, main_skill, support_gems, league, is_active, revision, updated_at, deleted_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         on conflict(id) do update set
           name = excluded.name,
           class = excluded.class,
           ascendancy = excluded.ascendancy,
           level = excluded.level,
           main_skill = excluded.main_skill,
           support_gems = excluded.support_gems,
           league = excluded.league,
           is_active = excluded.is_active,
           revision = excluded.revision,
           updated_at = excluded.updated_at,
           deleted_at = excluded.deleted_at`
      )
      .run(
        id,
        String(serverChar.name ?? "Exile"),
        (serverChar.class as string | null) ?? null,
        (serverChar.ascendancy as string | null) ?? null,
        typeof serverChar.level === "number" ? serverChar.level : null,
        ((serverChar.mainSkill ?? serverChar.main_skill) as string | null) ?? null,
        JSON.stringify(serverChar.supportGems ?? serverChar.support_gems ?? []),
        (serverChar.league as string | null) ?? null,
        serverChar.isActive || serverChar.is_active ? 1 : 0,
        Number(serverChar.revision ?? 1),
        String(serverChar.updatedAt ?? serverChar.updated_at ?? new Date().toISOString()),
        ((serverChar.deletedAt ?? serverChar.deleted_at) as string | null) ?? null
      );
  }

  applyServerGear(serverGear: Record<string, unknown>) {
    const id = String(serverGear.id ?? "");
    const characterId = String(serverGear.characterId ?? serverGear.character_id ?? "");
    const slot = String(serverGear.slot ?? "");
    if (!id || !characterId || !slot) return;
    this.db
      .prepare(
        `insert into gear (id, character_id, slot, raw_text, game_lang, parsed, ggg_item, revision, updated_at, deleted_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         on conflict(character_id, slot) do update set
           raw_text = excluded.raw_text,
           game_lang = excluded.game_lang,
           parsed = excluded.parsed,
           ggg_item = excluded.ggg_item,
           revision = excluded.revision,
           updated_at = excluded.updated_at,
           deleted_at = excluded.deleted_at`
      )
      .run(
        id,
        characterId,
        slot,
        String(serverGear.rawText ?? serverGear.raw_text ?? ""),
        ((serverGear.gameLang ?? serverGear.game_lang) as string | null) ?? null,
        JSON.stringify(serverGear.parsed ?? {}),
        serverGear.gggItem || serverGear.ggg_item
          ? JSON.stringify(serverGear.gggItem ?? serverGear.ggg_item)
          : null,
        Number(serverGear.revision ?? 1),
        String(serverGear.updatedAt ?? serverGear.updated_at ?? new Date().toISOString()),
        ((serverGear.deletedAt ?? serverGear.deleted_at) as string | null) ?? null
      );
  }
}

function parseJsonArray(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter((v): v is string => typeof v === "string");
  if (typeof raw !== "string" || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}
