import { BrowserWindow, globalShortcut, screen, type WebContents } from "electron";
import path from "node:path";
import { getShortcutBindings, type ShortcutBindings, type ShortcutId } from "../shared/shortcuts";
import { ShortcutRegistry } from "./shortcut-registry";
import type { CompanionSettings, CompanionSnapshot, OverlayPanelKind } from "../shared/types";
import { anchoredHudPoint, clampOverlayPoint, containsOverlayPoint, HUD_ANCHORS, nearestHudTarget } from "../shared/overlay-snap";

export type OverlayKind = "hud" | OverlayPanelKind;
type Bounds = { x: number; y: number; width: number; height: number };

export class OverlayManager {
  private hudWin: BrowserWindow | null = null;
  private regexWin: BrowserWindow | null = null;
  private buildWin: BrowserWindow | null = null;
  private buildReady = false;
  private buildRequested = false;
  private itemTipWin: BrowserWindow | null = null;
  private itemTipTimer: NodeJS.Timeout | null = null;
  private pointerTimer: NodeJS.Timeout | null = null;
  private hudIgnoring = false;
  private hudDragUntil = 0;
  private panelPlacement = new WeakMap<BrowserWindow, Bounds>();
  private hudSuppressMoveEvent = false;
  private itemTipPinned = false;
  private settings: CompanionSettings;
  private accountLinked = false;
  private capturingShortcut = false;
  private shortcuts = new ShortcutRegistry(globalShortcut, (id) => {
    if (id === "quickRegex") this.toggleRegexOverlay();
    else if (id === "buildOverlay") this.toggleBuildOverlay();
    else if (id === "itemComparison") this.toggleItemTip();
    else this.onShortcut(id);
  });

  private get overlaysEnabled() { return this.accountLinked && this.settings.overlayEnabled; }

  setAccountLinked(linked: boolean) {
    if (this.accountLinked === linked) return;
    this.accountLinked = linked;
    this.applySettings(this.settings);
  }

  constructor(
    initialSettings: CompanionSettings,
    private preloadPath: string,
    private rendererIndexPath: string,
    private onPositionChanged: (position: Partial<Pick<CompanionSettings, "overlayHudPos" | "overlayHudAnchor" | "overlayPanelPositions">>) => void,
    private onShortcut: (id: Exclude<ShortcutId, "quickRegex" | "itemComparison" | "buildOverlay">) => void
  ) {
    this.settings = initialSettings;
  }

  private loadOverlayUrl(win: BrowserWindow, kind: OverlayKind) {
    if (process.env.VITE_DEV_SERVER_URL) {
      const base = process.env.VITE_DEV_SERVER_URL.replace(/\/+$/, "");
      void win.loadURL(`${base}/#overlay=${kind}`);
    } else {
      void win.loadFile(this.rendererIndexPath, { hash: `overlay=${kind}` });
    }
  }

  private createTransparentWindow(opts: {
    width: number;
    height: number;
    x: number;
    y: number;
    focusable: boolean;
  }): BrowserWindow {
    const win = new BrowserWindow({
      width: opts.width,
      height: opts.height,
      x: opts.x,
      y: opts.y,
      frame: false,
      transparent: true,
      backgroundColor: "#00000000",
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      hasShadow: false,
      focusable: opts.focusable,
      show: false,
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });
    win.setAlwaysOnTop(true, "screen-saver");
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    return win;
  }

  private getAnchoredHudPos(width: number, height: number): { x: number; y: number } {
    const primary = screen.getPrimaryDisplay().workArea;
    const anchor = this.settings.overlayHudAnchor ?? "top-center";
    const saved = this.settings.overlayHudPos;

    if (anchor === "custom" && saved) {
      const display = screen.getAllDisplays().find(({ workArea }) => containsOverlayPoint(workArea, saved));
      if (display) return clampOverlayPoint(display.workArea, { width, height }, saved);
    }

    const isOnConnectedDisplay = saved && screen.getAllDisplays().some(({ workArea }) =>
      saved.x >= workArea.x && saved.x < workArea.x + workArea.width &&
      saved.y >= workArea.y && saved.y < workArea.y + workArea.height
    );
    const area = saved && isOnConnectedDisplay
      ? screen.getDisplayNearestPoint(saved).workArea
      : primary;
    return anchoredHudPoint(area, { width, height }, anchor === "custom" ? "top-center" : anchor);
  }

  applySettings(next: CompanionSettings) {
    this.settings = next;
    this.syncShortcuts();
    this.syncHudWindow();
    if (!this.overlaysEnabled || !getShortcutBindings(next).quickRegex) {
      this.hide("regex");
    }
    if (!this.overlaysEnabled) this.hide("build");
    if (!this.overlaysEnabled || !next.overlayItemTip) {
      this.hide("item-tip");
    }
  }

  checkShortcutChanges(current: ShortcutBindings, next: ShortcutBindings) {
    this.shortcuts.checkChanges(current, next);
  }

  setShortcutCapture(active: boolean) {
    if (this.capturingShortcut === active) return;
    this.capturingShortcut = active;
    this.syncShortcuts();
  }

  private syncShortcuts() {
    this.shortcuts.sync(getShortcutBindings(this.settings), (id) => {
      if (this.capturingShortcut) return false;
      if (id === "restoreWindow") return true;
      if (id === "toggleOverlays") return this.accountLinked;
      return this.overlaysEnabled;
    });
  }

  private syncHudWindow() {
    const shouldShow = this.overlaysEnabled && this.settings.overlayMapTimer;
    if (!shouldShow) {
      if (this.hudWin && !this.hudWin.isDestroyed()) {
        this.hudWin.hide();
      }
      this.stopPointerLoop();
      return;
    }

    const scale = this.settings.overlayScale ?? 1;
    const width = Math.round(460 * scale);
    const height = Math.round(138 * scale);
    const targetPos = this.getAnchoredHudPos(width, height);

    if (!this.hudWin || this.hudWin.isDestroyed()) {
      const win = this.createTransparentWindow({
        width,
        height,
        x: targetPos.x,
        y: targetPos.y,
        focusable: true
      });
      win.on("will-move", () => {
        this.hudDragUntil = process.platform === "win32" ? Infinity : Date.now() + 350;
      });
      win.on("moved", () => {
        if (process.platform === "win32") this.hudDragUntil = 0;
        if (this.hudSuppressMoveEvent || win.isDestroyed()) return;
        const bounds = win.getBounds();
        const area = screen.getDisplayMatching(bounds).workArea;
        const targets = HUD_ANCHORS.map((anchor) => ({
          anchor,
          point: anchoredHudPoint(area, bounds, anchor)
        }));
        const target = nearestHudTarget(bounds, targets, 56);
        const point = target?.point ?? clampOverlayPoint(area, bounds, bounds);
        const position = { overlayHudAnchor: target?.anchor ?? ("custom" as const), overlayHudPos: point };
        if (point.x !== bounds.x || point.y !== bounds.y) {
          this.hudSuppressMoveEvent = true;
          win.setPosition(point.x, point.y);
          setTimeout(() => { this.hudSuppressMoveEvent = false; }, 80);
        }
        if (this.settings.overlayHudAnchor !== position.overlayHudAnchor ||
            this.settings.overlayHudPos?.x !== point.x || this.settings.overlayHudPos?.y !== point.y) {
          this.settings = { ...this.settings, ...position };
          this.onPositionChanged(position);
        }
      });
      win.once("ready-to-show", () => {
        if (!win.isDestroyed() && this.overlaysEnabled && this.settings.overlayMapTimer) {
          this.hudIgnoring = false;
          this.applyHudIgnore(win, this.settings.overlayLocked);
          win.showInactive();
          this.startPointerLoop();
        }
      });
      this.loadOverlayUrl(win, "hud");
      this.hudWin = win;
    } else {
      this.hudSuppressMoveEvent = true;
      this.hudWin.setBounds({ x: targetPos.x, y: targetPos.y, width, height });
      setTimeout(() => {
        this.hudSuppressMoveEvent = false;
      }, 80);
      if (!this.hudWin.isVisible()) {
        this.hudWin.showInactive();
      }
      this.applyHudIgnore(this.hudWin, this.settings.overlayLocked);
      this.startPointerLoop();
    }
  }

  private applyHudIgnore(win: BrowserWindow, ignore: boolean) {
    if (ignore === this.hudIgnoring) return;
    this.hudIgnoring = ignore;
    win.setIgnoreMouseEvents(ignore, ignore ? { forward: true } : undefined);
  }

  /**
   * TrueDiv-inspired pointer watcher: even with click-through enabled, hovering
   * the top drag bar (~28px) releases mouse events so the user can drag the HUD
   * directly over the game, then restores click-through as soon as the cursor leaves.
   */
  private startPointerLoop() {
    if (this.pointerTimer) return;
    const tick = () => {
      this.pointerTimer = null;
      const win = this.hudWin;
      if (!win || win.isDestroyed() || !win.isVisible()) return;

      let near = false;
      if (!this.settings.overlayLocked) {
        this.applyHudIgnore(win, false);
      } else {
        const pt = screen.getCursorScreenPoint();
        const b = win.getBounds();
        const pad = 24;
        near = pt.x >= b.x - pad && pt.x <= b.x + b.width + pad && pt.y >= b.y - pad && pt.y <= b.y + b.height + pad;
        const inside = pt.x >= b.x && pt.x <= b.x + b.width && pt.y >= b.y && pt.y <= b.y + b.height;
        const dragBarH = Math.round(30 * (this.settings.overlayScale ?? 1));
        const onDragBar = inside && pt.y - b.y <= dragBarH;
        this.applyHudIgnore(win, !onDragBar && Date.now() >= this.hudDragUntil);
      }
      this.pointerTimer = setTimeout(tick, near ? 20 : 120);
    };
    this.pointerTimer = setTimeout(tick, 60);
  }

  private stopPointerLoop() {
    this.hudDragUntil = 0;
    if (this.pointerTimer) {
      clearTimeout(this.pointerTimer);
      this.pointerTimer = null;
    }
  }

  private getPanelBounds(kind: OverlayPanelKind): Bounds {
    const cursor = screen.getCursorScreenPoint();
    const saved = this.settings.overlayPanelPositions?.[kind];
    const savedDisplay = saved && screen.getAllDisplays().find(({ workArea }) => containsOverlayPoint(workArea, saved));
    const area = (savedDisplay || screen.getDisplayNearestPoint(cursor)).workArea;
    const scale = this.settings.overlayScale ?? 1;
    const sizes = { regex: { width: 460, height: 400 }, "item-tip": { width: 415, height: 470 },
      build: { width: Math.round(432 * scale), height: Math.round(500 * scale) } };
    const size = { width: Math.max(1, Math.min(sizes[kind].width, area.width - 24)),
      height: Math.max(1, Math.min(sizes[kind].height, area.height - 24)) };
    const point = savedDisplay && saved ? saved : kind === "regex"
      ? { x: Math.max(area.x + 12, Math.min(area.x + area.width - size.width - 12, cursor.x - size.width / 2)),
          y: Math.max(area.y + 12, Math.min(area.y + area.height - size.height - 12, cursor.y - 40)) }
      : { x: kind === "build" ? area.x + Math.max(0, area.width - size.width - 12) : area.x + (area.width - size.width) / 2,
          y: area.y + Math.floor((area.height - size.height) / 2) };
    return { ...size, ...clampOverlayPoint(area, size, point) };
  }

  private bindPanelPlacement(win: BrowserWindow, kind: OverlayPanelKind, initial: Bounds) {
    this.panelPlacement.set(win, initial);
    const persist = () => {
      if (!this.overlaysEnabled || win.isDestroyed() || !win.isVisible()) return;
      const bounds = win.getBounds();
      const previous = this.panelPlacement.get(win);
      if (previous && bounds.x === previous.x && bounds.y === previous.y) return;
      const point = clampOverlayPoint(screen.getDisplayMatching(bounds).workArea, bounds, bounds);
      this.panelPlacement.set(win, { ...bounds, ...point });
      if (point.x !== bounds.x || point.y !== bounds.y) win.setPosition(point.x, point.y);
      const saved = this.settings.overlayPanelPositions?.[kind];
      if (saved?.x === point.x && saved.y === point.y) return;
      const patch = { overlayPanelPositions: { ...this.settings.overlayPanelPositions, [kind]: point } };
      this.settings = { ...this.settings, ...patch };
      this.onPositionChanged(patch);
    };
    win.on("moved", persist);
    if (process.platform === "linux") {
      let timer: NodeJS.Timeout | undefined;
      win.on("move", () => {
        clearTimeout(timer);
        timer = setTimeout(persist, 250);
      });
      win.on("closed", () => clearTimeout(timer));
    }
  }

  private placePanel(win: BrowserWindow, bounds: Bounds) {
    this.panelPlacement.set(win, bounds);
    win.setBounds(bounds);
  }

  toggleRegexOverlay() {
    if (!this.overlaysEnabled) return;

    if (this.regexWin && !this.regexWin.isDestroyed() && this.regexWin.isVisible()) {
      this.regexWin.hide();
      return;
    }

    const bounds = this.getPanelBounds("regex");

    if (!this.regexWin || this.regexWin.isDestroyed()) {
      const win = this.createTransparentWindow({ ...bounds, focusable: true });
      this.bindPanelPlacement(win, "regex", bounds);
      win.on("blur", () => {
        if (!win.isDestroyed()) win.hide();
      });
      win.once("ready-to-show", () => {
        if (!win.isDestroyed() && this.overlaysEnabled) {
          win.show();
          win.focus();
        }
      });
      this.loadOverlayUrl(win, "regex");
      this.regexWin = win;
    } else {
      this.placePanel(this.regexWin, bounds);
      this.regexWin.show();
      this.regexWin.focus();
    }
  }

  ownsBuildOverlay(contents: WebContents) {
    return Boolean(this.buildWin && !this.buildWin.isDestroyed() && this.buildWin.webContents === contents);
  }

  toggleBuildOverlay() {
    if (!this.overlaysEnabled) return;
    if (this.buildRequested || this.buildWin?.isVisible()) {
      this.hide("build");
      return;
    }

    const bounds = this.getPanelBounds("build");
    this.buildRequested = true;

    if (!this.buildWin || this.buildWin.isDestroyed()) {
      const win = this.createTransparentWindow({ ...bounds, focusable: true });
      this.bindPanelPlacement(win, "build", bounds);
      this.buildWin = win;
      this.buildReady = false;
      win.on("blur", () => {
        if (!win.isDestroyed() && win.isVisible()) this.hide("build");
      });
      win.on("closed", () => {
        if (this.buildWin !== win) return;
        this.buildWin = null;
        this.buildReady = this.buildRequested = false;
      });
      win.once("ready-to-show", () => {
        if (win.isDestroyed() || this.buildWin !== win) return;
        this.buildReady = true;
        this.showRequestedBuild(win);
      });
      this.loadOverlayUrl(win, "build");
    } else {
      this.placePanel(this.buildWin, bounds);
      this.showRequestedBuild(this.buildWin);
    }
  }

  private showRequestedBuild(win: BrowserWindow) {
    if (!this.buildReady || !this.buildRequested || !this.overlaysEnabled) return;
    this.buildRequested = false;
    win.show();
    win.focus();
  }

  toggleItemTip() {
    if (!this.overlaysEnabled) return;
    if (this.itemTipWin && !this.itemTipWin.isDestroyed() && this.itemTipWin.isVisible()) {
      this.itemTipWin.hide();
      return;
    }
    this.showItemTip(true);
  }

  showItemTip(force = false) {
    if (!this.overlaysEnabled || (!force && !this.settings.overlayItemTip)) return;

    const bounds = this.getPanelBounds("item-tip");

    if (!this.itemTipWin || this.itemTipWin.isDestroyed()) {
      const win = this.createTransparentWindow({ ...bounds, focusable: true });
      this.bindPanelPlacement(win, "item-tip", bounds);
      win.on("blur", () => {
        if (!win.isDestroyed() && win.isVisible()) {
          win.hide();
        }
      });
      win.once("ready-to-show", () => {
        if (!win.isDestroyed() && this.overlaysEnabled) {
          win.show();
          win.focus();
        }
      });
      this.loadOverlayUrl(win, "item-tip");
      this.itemTipWin = win;
    } else {
      this.placePanel(this.itemTipWin, bounds);
      this.itemTipWin.show();
      this.itemTipWin.focus();
    }

    this.itemTipPinned = false;
    this.scheduleItemTipHide();
  }

  setItemTipPinned(pinned: boolean) {
    this.itemTipPinned = pinned;
    if (pinned) {
      if (this.itemTipTimer) clearTimeout(this.itemTipTimer);
      this.itemTipTimer = null;
    } else {
      this.scheduleItemTipHide();
    }
  }

  private scheduleItemTipHide() {
    if (this.itemTipTimer) clearTimeout(this.itemTipTimer);
    this.itemTipTimer = setTimeout(() => {
      if (!this.itemTipPinned) {
        const win = this.itemTipWin;
        if (win && !win.isDestroyed() && win.isVisible() && containsOverlayPoint(win.getBounds(), screen.getCursorScreenPoint())) {
          this.scheduleItemTipHide();
        } else {
          this.hide("item-tip");
        }
      }
    }, 9_000);
  }

  hide(kind: OverlayKind) {
    if (kind === "build") this.buildRequested = false;
    const win = kind === "hud" ? this.hudWin : kind === "regex" ? this.regexWin
      : kind === "build" ? this.buildWin : kind === "item-tip" ? this.itemTipWin : null;
    if (win && !win.isDestroyed() && win.isVisible()) {
      win.hide();
    }
  }

  broadcastSnapshot(snapshot: CompanionSnapshot) {
    this.setAccountLinked(snapshot.linkStatus.linked);
    if (!this.accountLinked) return;
    for (const win of [this.hudWin, this.regexWin, this.itemTipWin, this.buildWin]) {
      if (win && !win.isDestroyed()) {
        win.webContents.send("companion:snapshot", snapshot);
      }
    }
  }

  isHudVisible(): boolean {
    return Boolean(this.hudWin && !this.hudWin.isDestroyed() && this.hudWin.isVisible());
  }

  destroy() {
    this.shortcuts.clear();
    this.stopPointerLoop();
    if (this.itemTipTimer) clearTimeout(this.itemTipTimer);
    for (const win of [this.hudWin, this.regexWin, this.itemTipWin, this.buildWin]) {
      if (win && !win.isDestroyed()) {
        win.destroy();
      }
    }
    this.hudWin = null;
    this.regexWin = null;
    this.itemTipWin = null;
    this.buildWin = null;
    this.buildReady = this.buildRequested = false;
  }
}

export function resolvePreloadAndRendererPaths(mainDir: string) {
  return {
    preloadPath: path.join(mainDir, "preload.js"),
    rendererIndexPath: path.join(mainDir, "../../dist-renderer/index.html")
  };
}
