export type MapRunEntry = {
  id: string;
  areaId: string;
  namePt: string;
  areaLevel: number | null;
  startedAt: string;
  endedAt: string | null;
  durationSec: number;
  deaths: number;
  reentries: number;
  active: boolean;
};

export type ActSplit = {
  act: number;
  durationSec: number;
  deaths: number;
};

export type SessionStatsSnapshot = {
  running: boolean;
  startedAt: string | null;
  totalElapsedSec: number;
  currentAreaName: string | null;
  currentAct: number | null;
  currentZoneSec: number;
  inMap: boolean;
  hasVisitedEndgame: boolean;
  actSplits: ActSplit[];
  totalDeaths: number;
  mapsCompleted: number;
  avgMapSec: number | null;
  mapsPerHour: number | null;
  timeInMapsSec: number;
  timeInHideoutSec: number;
  timeInEndgameHubSec: number;
  recentMaps: MapRunEntry[];
};

const REENTRY_WINDOW_MS = 10 * 60_000;

function isHideoutOrTown(areaId: string, nameEn: string, town?: boolean): boolean {
  if (town) return true;
  return /hideout|encampment|caravan|ziggurat refuge|clearfell encampment/i.test(`${areaId} ${nameEn}`);
}

export function isEndgameMap(area: { areaId: string; nameEn: string; act: number | null; town?: boolean }): boolean {
  return /^map/i.test(area.areaId) && (area.act === null || area.act > 4)
    && !isHideoutOrTown(area.areaId, area.nameEn, area.town) && !/town|refuge|shelter/i.test(area.areaId);
}

export class SessionTracker {
  constructor(private visitedEndgame = false) {}

  get hasVisitedEndgame() { return this.visitedEndgame; }

  private running = true;
  private startedAt: number | null = null;
  private lastTickAt: number | null = null;
  private totalElapsedSec = 0;

  private currentAreaId: string | null = null;
  private currentAreaName: string | null = null;
  private currentAct: number | null = null;
  private currentZoneSec = 0;
  private currentInMap = false;
  private currentInHideout = false;

  private actSeconds = new Map<number, number>();
  private actDeaths = new Map<number, number>();
  private totalDeaths = 0;
  private timeInMapsSec = 0;
  private timeInHideoutSec = 0;
  private timeInEndgameHubSec = 0;

  private activeMap: MapRunEntry | null = null;
  private lastMap: MapRunEntry | null = null;
  private lastMapLeftAt = 0;
  private recentMaps: MapRunEntry[] = [];

  private flushElapsed(now = Date.now()) {
    if (!this.running || this.lastTickAt === null) {
      this.lastTickAt = now;
      return;
    }
    const delta = Math.max(0, Math.floor((now - this.lastTickAt) / 1000));
    if (delta === 0) return;

    this.lastTickAt += delta * 1000;
    this.totalElapsedSec += delta;
    this.currentZoneSec += delta;

    if (this.currentAct !== null) {
      this.actSeconds.set(this.currentAct, (this.actSeconds.get(this.currentAct) ?? 0) + delta);
    }
    if (this.currentInMap) {
      this.timeInMapsSec += delta;
      if (this.activeMap) {
        this.activeMap.durationSec += delta;
      }
    } else if (this.currentInHideout) {
      this.timeInHideoutSec += delta;
      if (this.visitedEndgame && (this.currentAct === null || this.currentAct > 4)) this.timeInEndgameHubSec += delta;
    }
  }

  onAreaEntered(input: {
    areaId: string;
    nameEn: string;
    namePt: string;
    act: number | null;
    areaLevel: number | null;
    town?: boolean;
    now?: number;
  }) {
    const now = input.now ?? Date.now();
    if (this.startedAt === null) {
      this.startedAt = now;
      this.lastTickAt = now;
    } else {
      this.flushElapsed(now);
    }

    const inHideout = isHideoutOrTown(input.areaId, input.nameEn, input.town);
    const inMap = isEndgameMap(input);
    if (inMap) this.visitedEndgame = true;

    // Leaving an active map
    if (this.activeMap && !inMap) {
      this.activeMap.active = false;
      this.activeMap.endedAt = new Date(now).toISOString();
      this.lastMap = this.activeMap;
      this.lastMapLeftAt = now;
      this.activeMap = null;
    }

    if (inMap) {
      // Check if re-entering the same map within the reentry window (TrueDiv-style)
      if (
        this.lastMap &&
        this.lastMap.areaId === input.areaId &&
        now - this.lastMapLeftAt <= REENTRY_WINDOW_MS
      ) {
        this.activeMap = this.lastMap;
        this.activeMap.active = true;
        this.activeMap.endedAt = null;
        this.activeMap.reentries += 1;
      } else if (!this.activeMap || this.activeMap.areaId !== input.areaId) {
        if (this.activeMap) {
          this.activeMap.active = false;
          this.activeMap.endedAt = new Date(now).toISOString();
        }
        const run: MapRunEntry = {
          id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
          areaId: input.areaId,
          namePt: input.namePt || input.nameEn,
          areaLevel: input.areaLevel,
          startedAt: new Date(now).toISOString(),
          endedAt: null,
          durationSec: 0,
          deaths: 0,
          reentries: 0,
          active: true
        };
        this.activeMap = run;
        this.recentMaps = [run, ...this.recentMaps].slice(0, 15);
      }
    }

    this.currentAreaId = input.areaId;
    this.currentAreaName = input.namePt || input.nameEn;
    this.currentAct = input.act;
    this.currentZoneSec = 0;
    this.currentInMap = inMap;
    this.currentInHideout = inHideout;
  }

  onDeath(now = Date.now()) {
    this.flushElapsed(now);
    this.totalDeaths += 1;
    if (this.currentAct !== null) {
      this.actDeaths.set(this.currentAct, (this.actDeaths.get(this.currentAct) ?? 0) + 1);
    }
    if (this.activeMap) {
      this.activeMap.deaths += 1;
    }
  }

  toggleRunning(now = Date.now()) {
    this.flushElapsed(now);
    this.running = !this.running;
    this.lastTickAt = now;
    if (this.running && this.startedAt === null) {
      this.startedAt = now;
    }
  }

  reset(now = Date.now()) {
    this.running = true;
    this.startedAt = now;
    this.lastTickAt = now;
    this.totalElapsedSec = 0;
    this.currentZoneSec = 0;
    this.actSeconds.clear();
    this.actDeaths.clear();
    this.totalDeaths = 0;
    this.timeInMapsSec = 0;
    this.timeInHideoutSec = 0;
    this.timeInEndgameHubSec = 0;
    this.activeMap = null;
    this.lastMap = null;
    this.lastMapLeftAt = 0;
    this.recentMaps = [];
  }

  getSnapshot(now = Date.now()): SessionStatsSnapshot {
    this.flushElapsed(now);
    const completed = this.recentMaps.filter((m) => !m.active);
    const completedCount = completed.length;
    const totalCompletedSec = completed.reduce((acc, m) => acc + m.durationSec, 0);
    const avgMapSec = completedCount > 0 ? Math.round(totalCompletedSec / completedCount) : null;
    const mapsPerHour =
      completedCount > 0 && this.totalElapsedSec >= 60
        ? Number(((completedCount / this.totalElapsedSec) * 3600).toFixed(1))
        : null;

    const actSplits: ActSplit[] = [1, 2, 3, 4].map((act) => ({
      act,
      durationSec: this.actSeconds.get(act) ?? 0,
      deaths: this.actDeaths.get(act) ?? 0
    }));

    return {
      running: this.running,
      startedAt: this.startedAt ? new Date(this.startedAt).toISOString() : null,
      totalElapsedSec: this.totalElapsedSec,
      currentAreaName: this.currentAreaName,
      currentAct: this.currentAct,
      currentZoneSec: this.currentZoneSec,
      inMap: this.currentInMap,
      hasVisitedEndgame: this.visitedEndgame,
      actSplits,
      totalDeaths: this.totalDeaths,
      mapsCompleted: completedCount,
      avgMapSec,
      mapsPerHour,
      timeInMapsSec: this.timeInMapsSec,
      timeInHideoutSec: this.timeInHideoutSec,
      timeInEndgameHubSec: this.timeInEndgameHubSec,
      recentMaps: this.recentMaps.map((m) => ({ ...m }))
    };
  }
}
