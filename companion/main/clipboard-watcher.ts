import { looksLikeItem } from "../shared/item-adapter";

export interface ClipboardReader {
  readText(): string | Promise<string>;
}

/**
 * Passive clipboard observer for Path of Exile 2 items copied by the player (Ctrl+C / Ctrl+Alt+C).
 * Complies with GGG third-party rules:
 * - Never sends keystrokes to the game.
 * - Never draws an overlay over the game.
 * - Ignores pre-existing clipboard contents at startup; only emits newly copied PoE2 items.
 */
export class PassiveClipboardWatcher {
  private timer: NodeJS.Timeout | null = null;
  private lastText: string | null = null;
  private busy = false;

  constructor(
    private reader: ClipboardReader,
    private onItemText: (rawText: string) => void,
    private intervalMs = 350
  ) {}

  async start() {
    this.stop();
    try {
      const initial = await this.reader.readText();
      this.lastText = typeof initial === "string" ? initial : "";
    } catch {
      this.lastText = "";
    }
    this.timer = setInterval(() => {
      void this.tick();
    }, this.intervalMs);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      const current = await this.reader.readText();
      const text = typeof current === "string" ? current : "";
      if (text === this.lastText) return;
      this.lastText = text;
      if (looksLikeItem(text)) {
        this.onItemText(text);
      }
    } finally {
      this.busy = false;
    }
  }
}
