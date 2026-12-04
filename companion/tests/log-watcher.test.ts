import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { LogWatcher, parseLine } = require("../vendor/guia/log-watcher.cjs") as {
  parseLine: (line: string) => Record<string, unknown> | null;
  LogWatcher: new (emit: (ev: Record<string, unknown>) => void) => {
    start(file: string | null): void;
    stop(): void;
  };
};

describe("LogWatcher (reused from zahduk/guia-do-exilado)", () => {
  it("parses area, bugged area id, c_ prefix, level, death, and login lines", () => {
    expect(
      parseLine('2026/12/03 21:40:12 12345 1a2b [INFO Client 100] Generating level 2 area "g1_2" with seed 999')
    ).toEqual({
      type: "area",
      areaId: "g1_2",
      areaLevel: 2,
      seed: "999",
      time: "2026/12/03 21:40:12"
    });

    expect(
      parseLine('2026/12/03 21:41:00 12345 1a2b [INFO Client 100] Generating level 30 area "c_g2_9_2_" with seed 123')
    ).toMatchObject({
      type: "area",
      areaId: "g2_9_2",
      areaLevel: 30
    });

    expect(
      parseLine("2026/12/03 21:42:00 12345 1a2b [INFO Client 100] : MeuMonk (Invoker) is now level 12")
    ).toMatchObject({
      type: "level",
      character: "MeuMonk",
      className: "Invoker",
      level: 12
    });

    expect(
      parseLine("2026/12/03 21:43:00 12345 1a2b [INFO Client 100] : MeuMonk has been slain.")
    ).toMatchObject({
      type: "death",
      character: "MeuMonk"
    });

    expect(
      parseLine("2026/12/03 21:44:00 12345 1a2b [INFO Client 100] Connected to sfo.login.pathofexile2.com in 35ms.")
    ).toMatchObject({
      type: "login"
    });
  });

  it("recovers the latest area and level from a sample Client.txt file", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "luminarch-log-"));
    const logPath = path.join(tmpDir, "Client.txt");
    fs.writeFileSync(
      logPath,
      [
        '2026/12/03 21:30:00 100 1 [INFO Client 1] Generating level 1 area "g1_1" with seed 1',
        "2026/12/03 21:35:00 100 1 [INFO Client 1] : MeuMonk (Monk) is now level 2",
        '2026/12/03 21:40:12 100 1 [INFO Client 1] Generating level 2 area "g1_2" with seed 2'
      ].join("\n") + "\n",
      "utf8"
    );

    const events: Record<string, unknown>[] = [];
    const watcher = new LogWatcher((ev) => events.push(ev));
    try {
      watcher.start(logPath);
      expect(events.some((e) => e.type === "area" && e.areaId === "g1_2" && e.initial === true)).toBe(true);
      expect(events.some((e) => e.type === "level" && e.level === 2 && e.initial === true)).toBe(true);
      expect(events.some((e) => e.type === "status" && e.ok === true)).toBe(true);
    } finally {
      watcher.stop();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
