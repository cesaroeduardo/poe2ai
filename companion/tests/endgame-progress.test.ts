import { describe, expect, it } from "vitest";
import { CompanionDatabase } from "../main/db";
import { resolveHomeChartsView } from "../shared/home-session-data";
import { SessionTracker } from "../main/session-tracker";

const campaign = { areaId: "g4_2", act: 4, nameEn: "Campaign", namePt: "Campanha", areaLevel: 70 };
const map = { areaId: "mapcrypt", act: null, nameEn: "Crypt", namePt: "Cripta", areaLevel: 65 };
const hideout = { areaId: "hideout", act: null, nameEn: "Hideout", namePt: "Esconderijo", areaLevel: 65, town: true };

describe("Endgame progress", () => {
  it("uses recorded progress by default and saves explicit chart preferences", () => {
    const db = new CompanionDatabase(":memory:");
    try {
      expect(resolveHomeChartsView(db.hasVisitedEndgame(), db.getSettings().homeChartsMode)).toBe("campaign");
      db.markEndgameVisited();
      expect(resolveHomeChartsView(db.hasVisitedEndgame(), db.getSettings().homeChartsMode)).toBe("endgame");
      db.updateSettings({ homeChartsMode: "campaign" });
      expect(resolveHomeChartsView(db.hasVisitedEndgame(), db.getSettings().homeChartsMode)).toBe("campaign");
      db.updateSettings({ homeChartsMode: "endgame" });
      expect(resolveHomeChartsView(false, db.getSettings().homeChartsMode)).toBe("endgame");
      db.updateSettings({ homeChartsMode: "auto" });
      expect(resolveHomeChartsView(db.hasVisitedEndgame(), db.getSettings().homeChartsMode)).toBe("endgame");
    } finally {
      db.close();
    }
  });
  it("detects entry into an Atlas map, not a high-level campaign zone or hideout", () => {
    const tracker = new SessionTracker();
    tracker.onAreaEntered({ ...campaign, now: 1000 });
    tracker.onAreaEntered({ ...hideout, now: 11000 });
    expect(tracker.getSnapshot(12000).hasVisitedEndgame).toBe(false);
    tracker.onAreaEntered({ ...map, now: 21000 });
    expect(tracker.getSnapshot(21000)).toMatchObject({ inMap: true, hasVisitedEndgame: true });
    tracker.onAreaEntered({ ...hideout, now: 31000 });
    expect(tracker.getSnapshot(41000)).toMatchObject({ timeInEndgameHubSec: 10, inMap: false, hasVisitedEndgame: true });
    tracker.reset(41000);
    expect(tracker.getSnapshot(41000)).toMatchObject({ hasVisitedEndgame: true, recentMaps: [] });
  });

  it("recovers an old map visit from local history without syncing changes", () => {
    const db = new CompanionDatabase(":memory:");
    try {
      db.recordAreaEvent({ areaId: "maprefuge", areaLevel: 65, eventType: "area", enqueueSync: false });
      expect(db.hasVisitedEndgame()).toBe(false);
      db.recordAreaEvent({ areaId: map.areaId, areaLevel: 65, eventType: "area", enqueueSync: false });
      db.recordAreaEvent({ areaId: campaign.areaId, areaLevel: 70, eventType: "area", enqueueSync: false });
      expect(db.hasVisitedEndgame()).toBe(true);
      expect(db.getMeta("visited_endgame")).toBe("1");
      expect(db.countOutbox()).toBe(0);
      expect(new SessionTracker(db.hasVisitedEndgame()).getSnapshot().hasVisitedEndgame).toBe(true);
    } finally {
      db.close();
    }
  });
});
