import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { CompanionUpdater, isNewerVersion } from "../main/updater";

const tempDirs: string[] = [];

function makeTempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "luminarch-updater-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("CompanionUpdater", () => {
  it("compares semver versions correctly", () => {
    expect(isNewerVersion("0.1.9", "0.1.8")).toBe(true);
    expect(isNewerVersion("companion-v0.2.0", "0.1.9")).toBe(true);
    expect(isNewerVersion("0.1.8", "0.1.8")).toBe(false);
    expect(isNewerVersion("0.1.7", "0.1.8")).toBe(false);
  });

  it("finds 0.1.13 from 0.1.12 even when GitHub lists 0.1.9 first", async () => {
    const assetName = "Luminarch Companion Setup 0.1.13.exe";
    const mockFetch: typeof fetch = async () => Response.json([
      { tag_name: "companion-v0.1.9" },
      { tag_name: "companion-v0.1.14", draft: true },
      { tag_name: "companion-v0.1.15", prerelease: true },
      { tag_name: "v99.0.0" },
      { tag_name: "companion-v0.1.13", assets: [
        { name: assetName, browser_download_url: "https://example.test/setup.exe" }
      ] },
      { tag_name: "companion-v0.1.12" }
    ]);
    const updater = new CompanionUpdater("0.1.12", () => {}, "win32", mockFetch, makeTempDir());

    await expect(updater.checkNow()).resolves.toMatchObject({
      available: true,
      latestVersion: "0.1.13",
      assetName,
      error: null
    });
  });

  it("checks GitHub releases, downloads the Windows installer in-app, and reuses cached downloads", async () => {
    const dir = makeTempDir();
    const payload = Buffer.from("MZ-fake-nsis-installer-payload-1234567890");

    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/releases")) {
        return new Response(
          JSON.stringify([
            {
              tag_name: "companion-v0.1.9",
              draft: false,
              prerelease: false,
              html_url: "https://github.com/cesaroeduardo/poe2ai/releases/tag/companion-v0.1.9",
              assets: [
                {
                  name: "Luminarch Companion 0.1.9.exe",
                  browser_download_url: "https://example.test/portable.exe"
                },
                {
                  name: "Luminarch Companion Setup 0.1.9.exe",
                  browser_download_url: "https://example.test/setup.exe"
                }
              ]
            }
          ]),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url === "https://example.test/setup.exe") {
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(payload.subarray(0, 16));
            controller.enqueue(payload.subarray(16));
            controller.close();
          }
        });
        return new Response(stream, {
          status: 200,
          headers: { "Content-Length": String(payload.byteLength) }
        });
      }

      return new Response("Not found", { status: 404 });
    };

    let stateChanges = 0;
    const updater = new CompanionUpdater("0.1.8", () => {
      stateChanges += 1;
    }, "win32", mockFetch, dir);

    const checked = await updater.checkNow();
    expect(checked.available).toBe(true);
    expect(checked.latestVersion).toBe("0.1.9");
    expect(checked.assetName).toBe("Luminarch Companion Setup 0.1.9.exe");
    expect(checked.downloadUrl).toBe("https://example.test/setup.exe");
    expect(checked.readyToInstall).toBe(false);

    const dl = await updater.downloadUpdate();
    expect(dl.ok).toBe(true);
    expect(dl.filePath).toBe(path.join(dir, "Luminarch Companion Setup 0.1.9.exe"));
    expect(fs.existsSync(dl.filePath!)).toBe(true);
    expect(fs.readFileSync(dl.filePath!)).toEqual(payload);
    expect(fs.existsSync(`${dl.filePath!}.part`)).toBe(false);

    const statusAfter = updater.getStatus();
    expect(statusAfter.readyToInstall).toBe(true);
    expect(statusAfter.downloadProgress).toBe(100);
    expect(statusAfter.downloadedBytes).toBe(payload.byteLength);
    expect(stateChanges).toBeGreaterThan(2);

    // A fresh updater instance should detect the already-downloaded file automatically
    const updater2 = new CompanionUpdater("0.1.8", () => {}, "win32", mockFetch, dir);
    const checked2 = await updater2.checkNow();
    expect(checked2.readyToInstall).toBe(true);
    expect(checked2.downloadedFilePath).toBe(dl.filePath);
  });
});
