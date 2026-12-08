type AscendancyInfo = { id: string; name: string };
type AscendancyNode = { id: string; x: number; y: number; ascendancyId?: string };
type AscendancyClass = { ascendancies?: AscendancyInfo[] };
const key = (input?: string | null) => input?.trim().toLowerCase();

/** Index of a class start in a published tree export, or -1 when that class has no start yet. */
export function findTreeClassStartIndex(
  classes: Array<{ name?: string }> | undefined,
  className: string | null | undefined
): number {
  const wanted = key(className);
  if (!wanted || !classes?.length) return -1;
  return classes.findIndex((entry) => key(entry.name) === wanted);
}

export function centerBuildAscendancy<T extends AscendancyNode>(
  nodes: T[], classes: AscendancyClass[], allocated: Set<string>, specId?: string, buildName?: string | null
): { nodes: T[]; selected?: AscendancyInfo; branch: T[] } {
  const classesById = new Map(classes.flatMap(entry => entry.ascendancies ?? []).map(s => [key(s.id), s]));
  const explicit = specId === "" ? null : classesById.get(key(specId));
  const fromAllocated = nodes.find(node => node.ascendancyId && allocated.has(node.id));
  const selected = specId === "" ? undefined : explicit
    ?? classesById.get(key(fromAllocated?.ascendancyId))
    ?? [...classesById.values()].find(entry => key(entry.name) === key(buildName));
  const regular = nodes.filter(node => !node.ascendancyId);
  if (!selected) return { nodes: regular, branch: [] };
  const original = nodes.filter(node => key(node.ascendancyId) === key(selected.id));
  if (!original.length) return { nodes: regular, branch: [] };
  const xs = original.map(node => node.x), ys = original.map(node => node.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const branch = original.map(node => ({ ...node, x: node.x - cx, y: node.y - cy }));
  return { nodes: [...regular, ...branch], selected, branch };
}
