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
  setBounds = vi.fn();
  focus = vi.fn();
  isDestroyed = () => this.destroyed;
  isVisible = () => this.visible;
  constructor(readonly options: unknown) {
    super();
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
    getDisplayNearestPoint: () => ({ workArea: { x: -800, y: 100, width: 800, height: 640 } })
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
