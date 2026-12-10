import { findPoe2Class } from "./poe2-classes";

// These are verified tags in grindinggear/poe2-skilltree-export.
// Do not substitute an older tree for an explicitly versioned import.
const DATA_TAGS: ReadonlyMap<string, string> = new Map([
  ["0_4", "0.4.0"],
  ["0.4", "0.4.0"],
  ["0.4.0", "0.4.0"],
  ["0_5", "0.5.2"],
  ["0.5", "0.5.2"],
  ["0.5.0", "0.5.0"],
  ["0.5.1", "0.5.1"],
  ["0.5.2", "0.5.2"]
]);

export function resolvePassiveTreeSource({
  version, buildVersion, editable, className, ascendancy, specAscendancy
}: {
  version?: string | null;
  buildVersion?: string | null;
  editable: boolean;
  className?: string | null;
  ascendancy?: string | null;
  specAscendancy?: string | null;
}): { tag: string | null; unavailable: "class" | "version" | null } {
  const classIds = [className, ascendancy, specAscendancy].map(name => findPoe2Class(name)?.id);
  // The 0.4/0.5 exports contain placeholder class starts for Duelist and Shadow,
  // not their playable 1.0 trees. Revisit when the official 1.0 export lands.
  if (classIds.includes("Duelist") || classIds.includes("Shadow")) {
    return { tag: null, unavailable: "class" };
  }

  const requested = version?.trim() || buildVersion?.trim() || (editable ? "0_5" : null);
  const tag = requested ? DATA_TAGS.get(requested) ?? null : null;
  return tag ? { tag, unavailable: null } : { tag, unavailable: "version" };
}
