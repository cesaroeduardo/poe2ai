export const SHORTCUTS = [
  { id: "restoreWindow", title: "Restaurar e maximizar o Companion", description: "Traz o Companion da bandeja ou de trás de outras janelas.", initial: "Alt+Shift+C" },
  { id: "toggleOverlays", title: "Ativar ou desativar overlays", description: "Liga ou desliga os overlays do Companion.", initial: "Alt+Shift+O" },
  { id: "toggleMapHud", title: "Mostrar ou ocultar HUD de mapa", description: "Alterna o painel de tempo de mapa e progresso.", initial: null },
  { id: "quickRegex", title: "Abrir ou fechar Quick Regex", description: "Abre a lista rápida de regex favoritas.", initial: "Alt+R" },
  { id: "buildOverlay", title: "Abrir ou fechar overlay da build", description: "Consulta gemas, equipamentos e notas da build ativa.", initial: "Alt+B" },
  { id: "itemComparison", title: "Abrir ou fechar comparador de itens", description: "Mostra a comparação e os controles para registrar o item copiado.", initial: null },
  { id: "lockHud", title: "Travar ou destravar HUD", description: "Alterna entre mover o HUD e deixar os cliques passarem.", initial: "Alt+Shift+L" }
] as const;

export type ShortcutId = (typeof SHORTCUTS)[number]["id"];
export type ShortcutBindings = Record<ShortcutId, string | null>;
const MODIFIERS = ["Ctrl", "Alt", "Shift", "Super"] as const;
const FUNCTION_KEY = /^F(?:[1-9]|1[0-9]|2[0-4])$/;
const KEY = /^(?:[A-Z0-9]|F(?:[1-9]|1[0-9]|2[0-4])|Up|Down|Left|Right|Home|End|PageUp|PageDown|Insert|Delete|Backspace|Space|Return|Tab)$/;

export function parseAccelerator(value: string): string | null {
  if (/^capslock$/i.test(value)) return "Capslock";
  if (FUNCTION_KEY.test(value.toUpperCase())) return value.toUpperCase();
  if (value.length > 60) return null;
  const parts = value.split("+");
  let key = parts.pop() ?? "";
  if (key.length === 1) key = key.toUpperCase();
  if (!KEY.test(key) || parts.length < 1 || new Set(parts).size !== parts.length) return null;
  if (parts.some((part) => !MODIFIERS.some((modifier) => modifier === part))) return null;
  if (!parts.some((part) => part === "Ctrl" || part === "Alt" || part === "Super")) return null;
  return [...MODIFIERS.filter((modifier) => parts.includes(modifier)), key].join("+");
}

export function getShortcutBindings(settings: {
  shortcutBindings?: Partial<ShortcutBindings>;
  overlayRegexShortcut?: boolean;
  overlayCapsLockShortcut?: boolean;
}): ShortcutBindings {
  const bindings = Object.fromEntries(SHORTCUTS.map(({ id, initial }) => [id, initial])) as ShortcutBindings;
  if (settings.overlayRegexShortcut === false) bindings.quickRegex = null;
  if (settings.overlayCapsLockShortcut === true) bindings.itemComparison = "Capslock";
  for (const { id } of SHORTCUTS) {
    const value = settings.shortcutBindings?.[id];
    if (value === null) bindings[id] = null;
    else if (typeof value === "string") {
      const key = parseAccelerator(value);
      if (key) bindings[id] = key;
    }
  }
  // Migrate existing users without stealing an Alt+B they already configured.
  if (settings.shortcutBindings?.buildOverlay === undefined &&
      SHORTCUTS.some(({ id }) => id !== "buildOverlay" && bindings[id] === bindings.buildOverlay)) {
    bindings.buildOverlay = null;
  }
  return bindings;
}

export function validateShortcutBindings(input: unknown): ShortcutBindings {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Configuração de atalhos inválida.");
  const record = input as Record<string, unknown>;
  const bindings = {} as ShortcutBindings;
  const seen = new Set<string>();
  for (const { id } of SHORTCUTS) {
    const value = record[id];
    if (value === null) {
      bindings[id] = null;
      continue;
    }
    const accelerator = typeof value === "string" ? parseAccelerator(value) : null;
    if (!accelerator) throw new Error("Use uma tecla de função (como F6) ou combine outra tecla com Ctrl, Alt ou a tecla do sistema.");
    if (/^(?:Ctrl|Super)(?:\+Alt)?\+[ACVXYZ]$/.test(accelerator)) {
      throw new Error("Essa combinação é reservada para cópia do jogo ou edição de texto.");
    }
    if (seen.has(accelerator)) throw new Error("Essa combinação já está em uso no Companion.");
    seen.add(accelerator);
    bindings[id] = accelerator;
  }
  return bindings;
}

export function keyboardAccelerator(event: {
  code: string; key: string; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean;
}): string | null {
  if (event.key === "CapsLock") return "Capslock";
  const special: Record<string, string> = {
    ArrowLeft: "Left", ArrowUp: "Up", ArrowDown: "Down", ArrowRight: "Right", Enter: "Return", " ": "Space"
  };
  const fallback = event.code.match(/^(?:Key|Digit)([A-Z0-9])$/)?.[1];
  const key = special[event.key] ?? (/^[a-z0-9]$/i.test(event.key) ? event.key : fallback ?? event.key);
  return parseAccelerator([
    ...(event.ctrlKey ? ["Ctrl"] : []), ...(event.altKey ? ["Alt"] : []),
    ...(event.shiftKey ? ["Shift"] : []), ...(event.metaKey ? ["Super"] : []), key
  ].join("+"));
}

export function shortcutLabel(value: string): string {
  return value.replace(/Capslock/g, "Caps Lock").replace(/Super/g, "Win / ⌘");
}
