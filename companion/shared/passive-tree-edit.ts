export type PassiveLink = { a: string; b: string };

export function allocatePassiveRoute(
  allocated: Iterable<number>,
  routeNodeIds: string[],
  starterIds: ReadonlySet<string>
): { nextNodes: number[]; addedNodes: number[] } {
  const current = new Set<number>(allocated);
  const addedNodes: number[] = [];

  for (const rawId of routeNodeIds) {
    if (starterIds.has(rawId)) continue;
    const numeric = Number(rawId);
    if (!Number.isFinite(numeric)) continue;
    if (!current.has(numeric)) {
      current.add(numeric);
      addedNodes.push(numeric);
    }
  }

  return { nextNodes: [...current], addedNodes };
}

export function deallocatePassiveNode(
  allocated: Iterable<number>,
  targetId: number,
  links: PassiveLink[],
  starterIds: ReadonlySet<string>
): { nextNodes: number[]; removedNodes: number[] } {
  const before = new Set<number>(allocated);
  if (!before.has(targetId)) {
    return { nextNodes: [...before], removedNodes: [] };
  }

  const remaining = new Set<number>(before);
  remaining.delete(targetId);

  // If no starters are known on this graph, only remove the target node.
  if (starterIds.size === 0) {
    return { nextNodes: [...remaining], removedNodes: [targetId] };
  }

  const adj = new Map<string, string[]>();
  const allowed = new Set<string>([...starterIds, ...[...remaining].map(String)]);
  for (const link of links) {
    if (!allowed.has(link.a) || !allowed.has(link.b)) continue;
    if (!adj.has(link.a)) adj.set(link.a, []);
    if (!adj.has(link.b)) adj.set(link.b, []);
    adj.get(link.a)!.push(link.b);
    adj.get(link.b)!.push(link.a);
  }

  const reachable = new Set<string>();
  const queue: string[] = [];
  for (const start of starterIds) {
    if (!reachable.has(start)) {
      reachable.add(start);
      queue.push(start);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const id = queue[head++];
    for (const next of adj.get(id) ?? []) {
      if (!reachable.has(next)) {
        reachable.add(next);
        queue.push(next);
      }
    }
  }

  const nextNodes: number[] = [];
  const removedNodes: number[] = [targetId];
  for (const id of remaining) {
    if (reachable.has(String(id))) {
      nextNodes.push(id);
    } else {
      removedNodes.push(id);
    }
  }

  return { nextNodes, removedNodes };
}

const tidyStat = (stat: string) =>
  stat.replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g, (_m, id, label) => label || id).trim();

export function aggregatePassiveStats(nodes: Array<{ stats?: string[] }>): Array<{ text: string; value: number | null }> {
  const numericTotals = new Map<string, { sum: number; sample: string }>();
  const plainCounts = new Map<string, number>();

  for (const node of nodes) {
    for (const raw of node.stats ?? []) {
      const clean = tidyStat(raw);
      if (!clean) continue;
      // Match a single signed or unsigned number in the stat line (e.g. "+10 to Dexterity" or "12% increased Damage").
      const matches = [...clean.matchAll(/([+-]?\d+(?:\.\d+)?)/g)];
      if (matches.length === 1) {
        const match = matches[0];
        const value = Number.parseFloat(match[1]);
        const key = clean.replace(match[1], "#");
        const existing = numericTotals.get(key);
        if (existing) {
          existing.sum += value;
        } else {
          numericTotals.set(key, { sum: value, sample: clean });
        }
      } else {
        plainCounts.set(clean, (plainCounts.get(clean) ?? 0) + 1);
      }
    }
  }

  const results: Array<{ text: string; value: number | null }> = [];
  for (const [template, entry] of numericTotals.entries()) {
    const hasPlus = entry.sample.trim().startsWith("+");
    const rounded = Number.isInteger(entry.sum) ? String(entry.sum) : entry.sum.toFixed(1);
    const formatted = `${hasPlus && entry.sum > 0 ? "+" : ""}${rounded}`;
    results.push({ text: template.replace("#", formatted), value: entry.sum });
  }
  for (const [text, count] of plainCounts.entries()) {
    results.push({ text: count > 1 ? `${text} (×${count})` : text, value: null });
  }

  return results.sort((a, b) => a.text.localeCompare(b.text, "en"));
}

export function extractTreeAttributes(nodes: Array<{ stats?: string[] }>): { str: number; dex: number; int: number } {
  let str = 0;
  let dex = 0;
  let int = 0;
  for (const node of nodes) {
    for (const raw of node.stats ?? []) {
      const stat = tidyStat(raw);
      const all = stat.match(/\+(\d+)\s+to\s+all\s+attributes/i);
      if (all) {
        const v = Number.parseInt(all[1], 10) || 0;
        str += v;
        dex += v;
        int += v;
        continue;
      }
      const mStr = stat.match(/\+(\d+)\s+(?:to\s+)?strength\b/i);
      if (mStr) str += Number.parseInt(mStr[1], 10) || 0;
      const mDex = stat.match(/\+(\d+)\s+(?:to\s+)?dexterity\b/i);
      if (mDex) dex += Number.parseInt(mDex[1], 10) || 0;
      const mInt = stat.match(/\+(\d+)\s+(?:to\s+)?intelligence\b/i);
      if (mInt) int += Number.parseInt(mInt[1], 10) || 0;
    }
  }
  return { str, dex, int };
}
