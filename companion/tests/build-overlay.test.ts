import { EventEmitter } from "node:events";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { CompanionSettings, CompanionSnapshot } from "../shared/types";
import { getShortcutBindings, validateShortcutBindings } from "../shared/shortcuts";
let OverlayManager: typeof import("../main/overlay-manager").OverlayManager;
beforeAll(async () => { ({ OverlayManager } = await import("../main/overlay-manager")); });

const state = vi.hoisted(() => ({
  windows: [] as MockWindow[],
  keys: new Map<string, () => void>()
}));

class MockWindow extends EventEmitter {
  visible = false;
  destroyed = false;
  webContents = { send: vi.fn() };
  loadFile = vi.fn();
  loadURL = vi.fn();
  setAlwaysOnTop = vi.fn();
  setVisibleOnAllWorkspaces = vi.fn();
  bounds: { x: number; y: number; width: number; height: number };
  setBounds = vi.fn((bounds: MockWindow["bounds"]) => { this.bounds = bounds; });
  setPosition = vi.fn((x: number, y: number) => { this.bounds = { ...this.bounds, x, y }; });
  getBounds = () => this.bounds;
  focus = vi.fn();
  isDestroyed = () => this.destroyed;
  isVisible = () => this.visible;
  constructor(readonly options: MockWindow["bounds"]) {
    super();
    this.bounds = { ...options };
    state.windows.push(this);
  }
  show() { this.visible = true; }
  hide() { this.visible = false; }
  destroy() { this.visible = false; this.destroyed = true; this.emit("closed"); }
}

vi.mock("electron", () => ({
  BrowserWindow: MockWindow,
  globalShortcut: {
    register(key: string, fn: () => void) { state.keys.set(key, fn); return true; },
    unregister(key: string) { state.keys.delete(key); }
  },
  screen: {
    getCursorScreenPoint: () => ({ x: 100, y: 100 }),
    getDisplayNearestPoint: () => ({ workArea: { x: -800, y: 100, width: 800, height: 640 } }),
    getDisplayMatching: () => ({ workArea: { x: -800, y: 100, width: 800, height: 640 } }),
    getAllDisplays: () => [{ workArea: { x: -800, y: 100, width: 800, height: 640 } }]
  }
}));

const settings = { overlayEnabled: true, overlayMapTimer: false, overlayScale: 1 } as CompanionSettings;

describe("build overlay", () => {
  beforeEach(() => { state.windows.length = 0; state.keys.clear(); });

  it("keeps a user's old Alt+B binding when adding the build shortcut", () => {
    const bindings = getShortcutBindings({ shortcutBindings: { quickRegex: "Alt+B" } });
    expect(bindings).toMatchObject({ quickRegex: "Alt+B", buildOverlay: null });
    expect(validateShortcutBindings(bindings)).toEqual(bindings);
    expect(getShortcutBindings({}).buildOverlay).toBe("Alt+B");
  });

  it("requires a linked account and enabled overlays, then toggles and follows live snapshots", () => {
    const manager = new OverlayManager(settings, "preload.js", "index.html", vi.fn(), vi.fn());
    manager.toggleBuildOverlay();
    expect(state.windows).toHaveLength(0);
    manager.setAccountLinked(true);
    state.keys.get("Alt+B")?.();
    const overlay = state.windows[0]!;
    expect(overlay.options).toMatchObject({ x: -444, y: 170, width: 432, height: 500, transparent: true, hasShadow: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
    expect(overlay.loadFile).toHaveBeenCalledWith("index.html", { hash: "overlay=build" });
    expect(overlay.visible).toBe(false);
    overlay.emit("ready-to-show");
    expect(overlay.visible).toBe(true);
    const snapshot = { linkStatus: { linked: true }, importedBuild: { name: "Build ativa" } } as CompanionSnapshot;
    manager.broadcastSnapshot(snapshot);
    expect(overlay.webContents.send).toHaveBeenCalledWith("companion:snapshot", snapshot);
    state.keys.get("Alt+B")?.();
    expect(overlay.visible).toBe(false);
    manager.toggleBuildOverlay();
    expect(overlay.visible).toBe(true);
    manager.setAccountLinked(false);
    expect(overlay.visible).toBe(false);
    expect(state.keys.has("Alt+B")).toBe(false);
    manager.destroy();
    expect(overlay.destroyed).toBe(true);
  });

  it("restores separately dragged panel positions after settings changes and clamps to the monitor", () => {
    let persisted = settings;
    const onMove = vi.fn(patch => { persisted = { ...persisted, ...patch }; });
    const manager = new OverlayManager(settings, "preload.js", "index.html", onMove, vi.fn());
    manager.setAccountLinked(true);
    manager.toggleBuildOverlay();
    const build = state.windows[0]!;
    build.emit("ready-to-show");
    build.setPosition(-760, 131);
    build.emit("moved");

    manager.toggleRegexOverlay();
    const regex = state.windows[1]!;
    regex.emit("ready-to-show");
    regex.setPosition(-990, 387);
    regex.emit("moved");
    expect(regex.getBounds()).toMatchObject({ x: -800, y: 340 });

    manager.showItemTip(true);
    const item = state.windows[2]!;
    item.emit("ready-to-show");
    item.setPosition(-700, 160);
    item.emit("moved");
    expect(persisted.overlayPanelPositions).toEqual({
      build: { x: -760, y: 131 }, regex: { x: -800, y: 340 }, "item-tip": { x: -700, y: 160 }
    });
    manager.applySettings({ ...persisted, overlayOpacity: 0.72 });

    for (const kind of ["build", "regex", "item-tip"] as const) manager.hide(kind);
    manager.toggleBuildOverlay();
    manager.toggleRegexOverlay();
    manager.showItemTip(true);
    expect(build.getBounds()).toMatchObject({ x: -760, y: 131 });
    expect(regex.getBounds()).toMatchObject({ x: -800, y: 340 });
    expect(item.getBounds()).toMatchObject({ x: -700, y: 160 });
    for (const win of [build, regex, item]) win.emit("moved");
    expect(onMove).toHaveBeenCalledTimes(3);
    manager.destroy();
  });

  it("falls back to a connected monitor when a saved position is unplugged", () => {
    const manager = new OverlayManager({ ...settings, overlayPanelPositions: { build: { x: 5000, y: 900 } } },
      "preload.js", "index.html", vi.fn(), vi.fn());
    manager.setAccountLinked(true);
    manager.toggleBuildOverlay();
    expect(state.windows[0]!.getBounds()).toMatchObject({ x: -444, y: 170 });
    manager.destroy();
  });

  it("does not show a pending overlay after a quick second press or when disabled", () => {
    const manager = new OverlayManager(settings, "preload.js", "index.html", vi.fn(), vi.fn());
    manager.setAccountLinked(true);
    manager.toggleBuildOverlay();
    const overlay = state.windows[0]!;
    manager.toggleBuildOverlay();
    overlay.emit("ready-to-show");
    expect(overlay.visible).toBe(false);
    manager.toggleBuildOverlay();
    expect(overlay.visible).toBe(true);
    overlay.emit("blur");
    expect(overlay.visible).toBe(false);
    manager.applySettings({ ...settings, overlayEnabled: false });
    manager.toggleBuildOverlay();
    expect(overlay.visible).toBe(false);
    manager.destroy();
  });
});
