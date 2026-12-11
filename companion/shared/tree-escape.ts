/**
 * Esc on the passive tree peels one layer at a time:
 * open chooser/hover card → pending (unapplied) changes → the fullscreen tree itself.
 */
export type TreeEscapeStep = "popover" | "pending" | null;

export function treeEscapeStep(state: { popoverOpen: boolean; pendingCount: number }): TreeEscapeStep {
  if (state.popoverOpen) return "popover";
  if (state.pendingCount > 0) return "pending";
  return null;
}

/** Marks tree roots that can consume an Esc the browser already used to leave fullscreen. */
export const TREE_ESCAPE_ATTR = "data-tree-escape";
export const TREE_ESCAPE_EVENT = "luminarch:tree-escape";

/**
 * Chromium may leave element fullscreen on Esc before the page sees the key. Ask the trees inside
 * `container` whether that Esc was theirs (they then cancel their own layer); true = keep the tree open.
 */
/** Structural so this file also compiles for the main process (no DOM lib there). */
type TreeContainer = { querySelectorAll(selector: string): ArrayLike<EventTarget> };

export function claimTreeEscape(container: TreeContainer | null | undefined): boolean {
  if (!container) return false;
  let claimed = false;
  const roots = container.querySelectorAll(`[${TREE_ESCAPE_ATTR}]`);
  for (let i = 0; i < roots.length; i++) {
    const event = new Event(TREE_ESCAPE_EVENT, { cancelable: true });
    roots[i].dispatchEvent(event);
    if (event.defaultPrevented) claimed = true;
  }
  return claimed;
}
