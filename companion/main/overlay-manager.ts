import { BrowserWindow, globalShortcut, screen } from "electron";
import path from "node:path";
import type { CompanionSettings, CompanionSnapshot } from "../shared/types";

export type OverlayKind = "hud" | "regex" | "item-tip";

export class OverlayManager {
  private hudWin: BrowserWindow | null = null;
  private regexWin: BrowserWindow | null = null;
  private itemTipWin: BrowserWindow | null = null;
  private itemTipTimer: NodeJS.Timeout | null = null;
  private itemTipPinned = false;
  private settings: CompanionSettings;

  constructor(
    initialSettings: CompanionSettings,
    private preloadPath: string,
    private rendererIndexPath: string,
    private onHudMoved: (pos: { x: number; y: number }) => void,
    private onToggleLock: () => void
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

  private getSafeHudPos(width: number, height: number): { x: number; y: number } {
    const primary = screen.getPrimaryDisplay().workArea;
    const saved = this.settings.overlayHudPos;
    if (saved) {
      const displays = screen.getAllDisplays();
      const insideAny = displays.some((d) => {
        const b = d.workArea;
        return (
          saved.x >= b.x - width + 60 &&
          saved.x <= b.x + b.width - 60 &&
          saved.y >= b.y &&
          saved.y <= b.y + b.height - 30
        );
      });
      if (insideAny) return saved;
    }
    return {
      x: Math.round(primary.x + (primary.width - width) / 2),
      y: primary.y + 12
    };
  }

  applySettings(next: CompanionSettings) {
    this.settings = next;
    this.syncShortcuts();
    this.syncHudWindow();
    if (!next.overlayEnabled || !next.overlayRegexShortcut) {
      this.hide("regex");
    }
    if (!next.overlayEnabled || !next.overlayItemTip) {
      this.hide("item-tip");
    }
  }

  private syncShortcuts() {
    globalShortcut.unregisterAll();
    if (!this.settings.overlayEnabled) return;

    if (this.settings.overlayRegexShortcut) {
      try {
        globalShortcut.register("Alt+R", () => {
          this.toggleRegexOverlay();
        });
      } catch {
        // Shortcut already taken by another app
      }
    }

    try {
      globalShortcut.register("Alt+Shift+L", () => {
        this.onToggleLock();
      });
    } catch {
      // ignore
    }

    if (this.settings.overlayCapsLockShortcut) {
      try {
        globalShortcut.register("Capslock", () => {
          this.toggleItemTip();
        });
      } catch {
        // ignore
      }
    }
  }

  private syncHudWindow() {
    const shouldShow = this.settings.overlayEnabled && this.settings.overlayMapTimer;
    if (!shouldShow) {
      if (this.hudWin && !this.hudWin.isDestroyed()) {
        this.hudWin.hide();
      }
      return;
    }

    const width = 460;
    const height = 66;
    if (!this.hudWin || this.hudWin.isDestroyed()) {
      const pos = this.getSafeHudPos(width, height);
      const win = this.createTransparentWindow({
        width,
        height,
        x: pos.x,
        y: pos.y,
        focusable: !this.settings.overlayLocked
      });
      win.on("moved", () => {
        if (!win.isDestroyed()) {
          const [x, y] = win.getPosition();
          this.onHudMoved({ x, y });
        }
      });
      win.once("ready-to-show", () => {
        if (!win.isDestroyed() && this.settings.overlayEnabled && this.settings.overlayMapTimer) {
          this.applyHudLockState(win);
          win.showInactive();
        }
      });
      this.loadOverlayUrl(win, "hud");
      this.hudWin = win;
    } else {
      this.applyHudLockState(this.hudWin);
      if (!this.hudWin.isVisible()) {
        this.hudWin.showInactive();
      }
    }
  }

  private applyHudLockState(win: BrowserWindow) {
    if (this.settings.overlayLocked) {
      win.setIgnoreMouseEvents(true, { forward: true });
      win.setFocusable(false);
    } else {
      win.setIgnoreMouseEvents(false);
      win.setFocusable(true);
    }
  }

  toggleRegexOverlay() {
    if (!this.settings.overlayEnabled) return;

    if (this.regexWin && !this.regexWin.isDestroyed() && this.regexWin.isVisible()) {
      this.regexWin.hide();
      return;
    }

    const width = 460;
    const height = 400;
    const cursor = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(cursor).workArea;
    const x = Math.max(
      display.x + 12,
      Math.min(display.x + display.width - width - 12, Math.round(cursor.x - width / 2))
    );
    const y = Math.max(
      display.y + 12,
      Math.min(display.y + display.height - height - 12, Math.round(cursor.y - 40))
    );

    if (!this.regexWin || this.regexWin.isDestroyed()) {
      const win = this.createTransparentWindow({
        width,
        height,
        x,
        y,
        focusable: true
      });
      win.on("blur", () => {
        if (!win.isDestroyed()) win.hide();
      });
      win.once("ready-to-show", () => {
        if (!win.isDestroyed()) {
          win.show();
          win.focus();
        }
      });
      this.loadOverlayUrl(win, "regex");
      this.regexWin = win;
    } else {
      this.regexWin.setPosition(x, y);
      this.regexWin.show();
      this.regexWin.focus();
    }
  }

  toggleItemTip() {
    if (!this.settings.overlayEnabled) return;
    if (this.itemTipWin && !this.itemTipWin.isDestroyed() && this.itemTipWin.isVisible()) {
      this.itemTipWin.hide();
      return;
    }
    this.showItemTip(true);
  }

  showItemTip(force = false) {
    if (!this.settings.overlayEnabled || (!force && !this.settings.overlayItemTip)) return;

    const width = 415;
    const height = 470;
    const display = screen.getPrimaryDisplay().workArea;
    const x = display.x + display.width - width - 18;
    const y = display.y + 78;

    if (!this.itemTipWin || this.itemTipWin.isDestroyed()) {
      const win = this.createTransparentWindow({
        width,
        height,
        x,
        y,
        focusable: true
      });
      win.once("ready-to-show", () => {
        if (!win.isDestroyed()) {
          win.showInactive();
        }
      });
      this.loadOverlayUrl(win, "item-tip");
      this.itemTipWin = win;
    } else {
      this.itemTipWin.setPosition(x, y);
      this.itemTipWin.showInactive();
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
        this.hide("item-tip");
      }
    }, 9_000);
  }

  hide(kind: OverlayKind) {
    const win = kind === "hud" ? this.hudWin : kind === "regex" ? this.regexWin : this.itemTipWin;
    if (win && !win.isDestroyed() && win.isVisible()) {
      win.hide();
    }
  }

  broadcastSnapshot(snapshot: CompanionSnapshot) {
    for (const win of [this.hudWin, this.regexWin, this.itemTipWin]) {
      if (win && !win.isDestroyed()) {
        win.webContents.send("companion:snapshot", snapshot);
      }
    }
  }

  isHudVisible(): boolean {
    return Boolean(this.hudWin && !this.hudWin.isDestroyed() && this.hudWin.isVisible());
  }

  destroy() {
    globalShortcut.unregisterAll();
    if (this.itemTipTimer) clearTimeout(this.itemTipTimer);
    for (const win of [this.hudWin, this.regexWin, this.itemTipWin]) {
      if (win && !win.isDestroyed()) {
        win.destroy();
      }
    }
    this.hudWin = null;
    this.regexWin = null;
    this.itemTipWin = null;
  }
}

export function resolvePreloadAndRendererPaths(mainDir: string) {
  return {
    preloadPath: path.join(mainDir, "preload.js"),
    rendererIndexPath: path.join(mainDir, "../../dist-renderer/index.html")
  };
}
