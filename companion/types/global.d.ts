import type { LuminarchBridge } from "../main/preload";

declare global {
  interface Window {
    luminarch: LuminarchBridge;
  }
}

export {};
