import { describe, expect, it } from "vitest";
import { SessionTracker, type SessionStatsSnapshot } from "../main/session-tracker";
import { homeSessionData } from "../shared/home-session-data";

describe("Home session charts", () => {
  it("keeps the elapsed split local to the two recorded categories", () => {
    const session = new SessionTracker().getSnapshot();
    const data = homeSessionData({ ...session, totalElapsedSec: 900, timeInMapsSec: 400, timeInEndgameHubSec: 100 });
    expect(data.splitTotal).toBe(500);
    expect(data.acts).toEqual([]);
    expect(data.recentAverage).toBeNull();
  });
  it("orders ended maps and excludes the active one from the average", () => {
    const session = new SessionTracker().getSnapshot();
    const run = (id: string, seconds: number, active = false): SessionStatsSnapshot["recentMaps"][number] => ({
      id, namePt: id, areaId: id, areaLevel: null, durationSec: seconds, deaths: 0, reentries: 0, active,
      startedAt: `2026-01-01T00:0${id}:00Z`, endedAt: active ? null : `2026-01-01T00:0${id}:59Z`
    });
    const data = homeSessionData({ ...session, recentMaps: [run("3", 200, true), run("2", 40), run("1", 20)], actSplits: [
      { act: 1, durationSec: 120, deaths: 0 }, { act: 2, durationSec: 0, deaths: 0 }
    ] });
    expect(data.maps.map(map => map.id)).toEqual(["1", "2"]);
    expect(data.recentAverage).toBe(30);
    expect(data.acts.map(act => act.act)).toEqual([1]);
  });
});
