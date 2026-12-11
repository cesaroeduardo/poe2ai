import type { ImportedDotBuild } from "./dotbuild";
import { requiredLevelForPassives } from "./build-validation";
import { DEFAULT_TREE_VERSION } from "./passive-tree-source";

export type PassiveWeaponSetMode = "all" | "set1" | "set2";

/** One click on the editable tree: the full node list after the click and what it changed. */
export type PassiveNodeChange = {
  nextNodes: number[];
  added: number[];
  removed: number[];
  mode: PassiveWeaponSetMode;
};

/** Applies one tree change to a build: spec nodes, weapon-set membership and level from passives. */
export function applyPassiveNodeChange(current: ImportedDotBuild, specIndex: number, change: PassiveNodeChange): ImportedDotBuild {
  const { nextNodes, added, removed, mode } = change;
  const currentSpecs = current.passiveSpecs?.length
    ? [...current.passiveSpecs]
    : [{ title: "Principal", version: current.treeVersion ?? DEFAULT_TREE_VERSION, ascendancyId: current.ascendancy ?? undefined, nodes: [] }];
  const targetSpec = currentSpecs[specIndex] ?? currentSpecs[0];
  currentSpecs[specIndex] = { ...targetSpec, nodes: nextNodes };

  const prevWs = current.weaponSetSpecs?.[specIndex] ?? { set1: [], set2: [] };
  const removedSet = new Set(removed);
  let set1 = prevWs.set1.filter((id) => !removedSet.has(id));
  let set2 = prevWs.set2.filter((id) => !removedSet.has(id));
  if (mode === "set1") set1 = [...new Set([...set1, ...added])];
  if (mode === "set2") set2 = [...new Set([...set2, ...added])];

  return {
    ...current,
    level: current.levelFromPassives ? requiredLevelForPassives(nextNodes.length) : current.level,
    passiveSpecs: currentSpecs,
    activePassiveSpec: specIndex,
    weaponSetSpecs: { ...(current.weaponSetSpecs ?? {}), [specIndex]: { set1, set2 } }
  };
}

/** Commits a queue of pending tree changes as a single build update (one undo step). */
export function applyPendingPassiveChanges(current: ImportedDotBuild, specIndex: number, changes: PassiveNodeChange[]): ImportedDotBuild {
  return changes.reduce((build, change) => applyPassiveNodeChange(build, specIndex, change), current);
}

/** Nodes the pending state adds to or removes from the saved allocation. */
export function pendingPassiveDiff(saved: number[], pending: number[]): { added: number[]; removed: number[] } {
  const savedSet = new Set(saved), pendingSet = new Set(pending);
  return {
    added: [...pendingSet].filter((id) => !savedSet.has(id)),
    removed: [...savedSet].filter((id) => !pendingSet.has(id))
  };
}

/**
 * Whether a tree click is held for "Aplicar" instead of changing the build right away.
 * With the test mode off clicks apply immediately, but a preview that is already open keeps
 * collecting changes, so a half-built preview is never mixed into the saved build by accident.
 */
export function shouldQueuePassiveChange(testMode: boolean, pendingCount: number): boolean {
  return testMode || pendingCount > 0;
}
