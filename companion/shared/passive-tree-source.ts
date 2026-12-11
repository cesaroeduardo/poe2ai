import { findPoe2Class } from "./poe2-classes";

/**
 * Commit of grindinggear/poe2-skilltree-export tagged `1.0.0` ("1.0.0 preview", 11 Dec 2026).
 * Pinned by SHA so a later re-tag cannot silently change the tree under existing builds.
 */
export const TREE_1_0_REF = "73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18";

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
  ["0.5.2", "0.5.2"],
  ["1_0", TREE_1_0_REF],
  ["1.0", TREE_1_0_REF],
  ["1.0.0", TREE_1_0_REF]
]);

/** Tree version used for new builds, new specs and versionless editable trees. */
export const DEFAULT_TREE_VERSION = "1_0";

const LAUNCH_CLASS_TAGS: ReadonlySet<string> = new Set([TREE_1_0_REF]);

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
  const requested = version?.trim() || buildVersion?.trim() || (editable ? DEFAULT_TREE_VERSION : null);
  const tag = requested ? DATA_TAGS.get(requested) ?? null : null;

  // The 0.4/0.5 exports contain placeholder class starts for Duelist and Shadow,
  // not their playable trees. Only the 1.0 export has them.
  const classIds = [className, ascendancy, specAscendancy].map(name => findPoe2Class(name)?.id);
  const launchClass = classIds.includes("Duelist") || classIds.includes("Shadow");
  if (launchClass && !(tag && LAUNCH_CLASS_TAGS.has(tag))) {
    // Builds created before 1.0 became the default were saved with 0_5, and
    // imports can carry an older treeVersion. Those classes have no older
    // playable tree, so show their 1.0 tree instead of blocking the editor.
    // An unknown explicit version is still reported as unavailable.
    if (tag || !requested) return { tag: TREE_1_0_REF, unavailable: null };
    return { tag: null, unavailable: "class" };
  }

  return tag ? { tag, unavailable: null } : { tag, unavailable: "version" };
}
