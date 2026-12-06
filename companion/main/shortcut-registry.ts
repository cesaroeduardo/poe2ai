import { SHORTCUTS, type ShortcutBindings, type ShortcutId } from "../shared/shortcuts";

type Registrar = {
  register(accelerator: string, callback: () => void): boolean;
  unregister(accelerator: string): void;
};

export class ShortcutRegistry {
  private assigned = new Map<ShortcutId, string>();

  constructor(private registrar: Registrar, private invoke: (id: ShortcutId) => void) {}

  sync(bindings: ShortcutBindings, enabled: (id: ShortcutId) => boolean) {
    for (const [id, key] of this.assigned) {
      if (key === bindings[id] && enabled(id)) continue;
      this.registrar.unregister(key);
      this.assigned.delete(id);
    }
    for (const { id } of SHORTCUTS) {
      const key = bindings[id];
      if (!key || !enabled(id) || this.assigned.has(id)) continue;
      if (this.tryRegister(key, () => this.invoke(id))) this.assigned.set(id, key);
    }
  }

  checkChanges(current: ShortcutBindings, next: ShortcutBindings) {
    const owned = new Set(this.assigned.values());
    for (const { id } of SHORTCUTS) {
      const key = next[id];
      if (!key || key === current[id] || owned.has(key)) continue;
      if (!this.tryRegister(key, () => {})) {
        throw new Error(`${key} não está disponível. Outra aplicação ou o sistema pode estar usando esse atalho.`);
      }
      this.registrar.unregister(key);
    }
  }

  clear() {
    for (const key of this.assigned.values()) this.registrar.unregister(key);
    this.assigned.clear();
  }

  private tryRegister(key: string, action: () => void) {
    try {
      return this.registrar.register(key, action);
    } catch {
      return false;
    }
  }
}
