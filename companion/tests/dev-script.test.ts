import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("npm run dev", () => {
  it("opens Electron on the Vite server instead of the stale dist-renderer build", () => {
    const pkg = JSON.parse(read("../package.json")) as { scripts: Record<string, string> };
    expect(pkg.scripts.dev).toContain("scripts/dev-electron.cjs");
    expect(pkg.scripts.dev).not.toMatch(/&& electron \./);
    expect(read("../scripts/dev-electron.cjs")).toContain('VITE_DEV_SERVER_URL: process.env.VITE_DEV_SERVER_URL || "http://localhost:5175"');
    // main.ts only uses the dev server when this variable is set.
    expect(read("../main/main.ts")).toContain("process.env.VITE_DEV_SERVER_URL");
  });
});
