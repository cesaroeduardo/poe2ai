/** CSS-pixel boundary below the native title bar, or zero in overlays without a title bar. */
export function windowContentTop(doc: Document) {
  return Math.max(0, doc.querySelector(".app-frame > .win-titlebar")?.getBoundingClientRect().bottom ?? 0);
}
