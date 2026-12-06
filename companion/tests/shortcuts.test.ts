import { describe, expect, it, vi } from "vitest";
import { getShortcutBindings, keyboardAccelerator, validateShortcutBindings } from "../shared/shortcuts";
import { ShortcutRegistry } from "../main/shortcut-registry";

describe("Companion shortcuts", () => {
  it("preserves legacy toggles and honors explicit unassigned bindings", () => {
    expect(getShortcutBindings({ overlayRegexShortcut: false, overlayCapsLockShortcut: true }))
      .toMatchObject({ quickRegex: null, itemComparison: "Capslock", lockHud: "Alt+Shift+L", restoreWindow: "Alt+Shift+C" });
    expect(getShortcutBindings({ overlayCapsLockShortcut: true, shortcutBindings: { itemComparison: null } }).itemComparison).toBeNull();
  });

  it("normalizes the captured key and rejects duplicate and game clipboard bindings", () => {
    const base = getShortcutBindings({});
    expect(keyboardAccelerator({ key: "j", code: "KeyJ", ctrlKey: false, altKey: true, shiftKey: true, metaKey: false })).toBe("Alt+Shift+J");
    expect(() => validateShortcutBindings({ ...base, quickRegex: "Shift+Alt+L" })).toThrow("já está em uso");
    expect(() => validateShortcutBindings({ ...base, quickRegex: "Ctrl+Alt+C" })).toThrow("reservada");
    expect(() => validateShortcutBindings({ ...base, quickRegex: "X" })).toThrow("Use uma tecla de função");
  });

  it("accepts F6 and other function keys without modifiers", () => {
    const base = getShortcutBindings({});
    expect(keyboardAccelerator({ key: "F6", code: "F6", ctrlKey: false, altKey: false, shiftKey: false, metaKey: false })).toBe("F6");
    expect(validateShortcutBindings({ ...base, quickRegex: "f6" }).quickRegex).toBe("F6");
    expect(() => validateShortcutBindings({ ...base, quickRegex: "F6", restoreWindow: "F6" })).toThrow("já está em uso");
  });

  it("keeps the current hotkey on a conflict, remaps it, and releases it when suspended", () => {
    const active = new Map<string, () => void>();
    const registrar = {
      register: vi.fn((key: string, cb: () => void) => {
        if (key === "Alt+Q" || active.has(key)) return false;
        active.set(key, cb);
        return true;
      }),
      unregister: vi.fn((key: string) => { active.delete(key); })
    };
    const call = vi.fn();
    const registry = new ShortcutRegistry(registrar, call);
    const base = getShortcutBindings({});
    const enabled = (id: string) => id === "restoreWindow" || id === "quickRegex";
    registry.sync(base, enabled);
    registry.sync(base, enabled);
    expect(registrar.register).toHaveBeenCalledTimes(2);
    expect(() => registry.checkChanges(base, { ...base, quickRegex: "Alt+Q" })).toThrow("não está disponível");
    expect(active.has("Alt+R")).toBe(true);

    const next = { ...base, quickRegex: "Alt+Y" };
    registry.checkChanges(base, next);
    registry.sync(next, enabled);
    expect(active.has("Alt+R")).toBe(false);
    active.get("Alt+Y")?.();
    expect(call).toHaveBeenCalledWith("quickRegex");
    registry.sync(next, () => false);
    expect(active.size).toBe(0);
    registry.sync(next, enabled);
    active.get("Alt+Shift+C")?.();
    expect(call).toHaveBeenCalledWith("restoreWindow");
  });
});
