// PoB serializes roll sliders as nested XML items, not as equipment stats.
export function stripPobModRanges(text: string) {
  return text
    .replace(/<ModRange\b(?:[^<>"']|"[^"]*"|'[^']*')*\/\s*>/gi, "")
    .replace(/&lt;ModRange\b(?:(?!&gt;)[\s\S])*?\/\s*&gt;/gi, "");
}

// Import formats and older saved builds may still carry PoB's inline tags.
export function readBuildMod(text: string) {
  const metadata = /\{(rune|enchant|custom|implicit|explicit|crafted|fractured|corrupted|range|variant|tags)(?::[^}\r\n]*)?\}/gi;
  let rune = false;
  let enchant = false;
  let custom = false;
  let implicit = false;
  const cleaned = stripPobModRanges(text).replace(metadata, (_tag, name: string) => {
    const kind = name.toLowerCase();
    rune ||= kind === "rune";
    enchant ||= kind === "enchant";
    custom ||= kind === "custom";
    implicit ||= kind === "implicit";
    return "";
  }).trim();
  return {
    text: cleaned,
    kind: rune ? "rune" as const : enchant ? "enchant" as const : custom ? "other" as const : implicit ? "implicit" as const : undefined
  };
}

export function buildModSignature(text: string) {
  return readBuildMod(text).text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\{[^}]*\}/g, "")
    .replace(/[−–—]/g, "-")
    .replace(/[+-]?\(?[+-]?\d+(?:[.,]\d+)?(?:\s*-\s*[+-]?\d+(?:[.,]\d+)?)?\)?/g, "#")
    .replace(/\s+/g, " ")
    .trim();
}
