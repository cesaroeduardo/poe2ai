import { describe, expect, it } from "vitest";
import { claimTreeEscape, TREE_ESCAPE_ATTR, TREE_ESCAPE_EVENT, treeEscapeStep } from "../shared/tree-escape";

describe("treeEscapeStep", () => {
  it("closes the chooser/hover card before anything else", () => {
    expect(treeEscapeStep({ popoverOpen: true, pendingCount: 3 })).toBe("popover");
  });
  it("then cancels pending changes", () => {
    expect(treeEscapeStep({ popoverOpen: false, pendingCount: 2 })).toBe("pending");
  });
  it("lets Esc through (close fullscreen) when nothing is open or pending", () => {
    expect(treeEscapeStep({ popoverOpen: false, pendingCount: 0 })).toBeNull();
  });
});

describe("claimTreeEscape", () => {
  function fakeRoot(claim: boolean) {
    const target = new EventTarget();
    target.addEventListener(TREE_ESCAPE_EVENT, (event) => { if (claim) event.preventDefault(); });
    return target;
  }
  function container(roots: EventTarget[]) {
    return { querySelectorAll: (selector: string) => { expect(selector).toBe(`[${TREE_ESCAPE_ATTR}]`); return roots; } };
  }
  it("keeps the tree open when a tree claims the Esc", () => {
    expect(claimTreeEscape(container([fakeRoot(false), fakeRoot(true)]))).toBe(true);
  });
  it("lets the dialog close when no tree claims it", () => {
    expect(claimTreeEscape(container([fakeRoot(false)]))).toBe(false);
    expect(claimTreeEscape(null)).toBe(false);
  });
});
