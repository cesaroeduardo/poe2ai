import type { HomeChartsMode, SessionStatsSnapshot } from "./types";

export function resolveHomeChartsView(hasVisitedEndgame: boolean, mode?: HomeChartsMode) {
  if (mode === "campaign" || mode === "endgame") return mode;
  return hasVisitedEndgame ? "endgame" : "campaign";
}

export function homeSessionData(session: SessionStatsSnapshot) {
  const maps = session.recentMaps.filter((map) => !map.active && map.endedAt !== null)
    .slice().sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const acts = session.actSplits.filter((act) => act.durationSec > 0 || act.deaths > 0);
  const split = [
    { id: "maps", label: "Mapas", seconds: session.timeInMapsSec, color: "#79b9fb" },
    { id: "hideout", label: "Áreas de apoio", seconds: session.timeInEndgameHubSec, color: "#68c6ae" }
  ];
  return {
    maps, acts, split,
    splitTotal: split.reduce((sum, item) => sum + item.seconds, 0),
    recentAverage: maps.length ? Math.round(maps.reduce((sum, map) => sum + map.durationSec, 0) / maps.length) : null
  };
}
