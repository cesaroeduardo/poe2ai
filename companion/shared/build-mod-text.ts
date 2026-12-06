// PoB serializes roll sliders as nested XML items, not as equipment stats.
export function stripPobModRanges(text: string) {
  return text
    .replace(/<ModRange\b(?:[^<>"']|"[^"]*"|'[^']*')*\/\s*>/gi, "")
    .replace(/&lt;ModRange\b(?:(?!&gt;)[\s\S])*?\/\s*&gt;/gi, "");
}

export function buildModSignature(text: string) {
  return stripPobModRanges(text)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\{[^}]*\}/g, "")
    .replace(/[−–—]/g, "-")
    .replace(/[+-]?\(?[+-]?\d+(?:[.,]\d+)?(?:\s*-\s*[+-]?\d+(?:[.,]\d+)?)?\)?/g, "#")
    .replace(/\s+/g, " ")
    .trim();
}
