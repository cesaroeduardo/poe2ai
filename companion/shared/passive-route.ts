export type PassiveRouteNode = { id: string; cost: 0 | 1 };
export type PassiveRouteLink = { a: string; b: string; segment: string };
type Route = { points: number; nodes: string[]; segments: string[] };

// Multi-source 0–1 BFS, minimized by points spent rather than distance on screen.
// Only passives and connections admitted by the map are in the graph.
export function buildPassiveRoutes(nodes: PassiveRouteNode[], links: PassiveRouteLink[], startIds: Iterable<string>) {
  const costs = new Map(nodes.map(n => [n.id, n.cost]));
  const graph = new Map(nodes.map(n => [n.id, [] as { to: string; segment: string }[]]));
  for (const link of links) {
    if (!graph.has(link.a) || !graph.has(link.b)) continue;
    graph.get(link.a)!.push({ to: link.b, segment: link.segment });
    graph.get(link.b)!.push({ to: link.a, segment: link.segment });
  }
  const dist = new Map<string, number>();
  const parent = new Map<string, { from: string; segment: string }>();
  let head = 0, tail = 0;
  const queue = new Map<number, string>();
  for (const id of startIds) {
    if (!graph.has(id) || dist.has(id)) continue;
    dist.set(id, 0);
    queue.set(tail++, id);
  }
  while (head < tail) {
    const id = queue.get(head)!;
    queue.delete(head++);
    const previous = dist.get(id)!;
    for (const { to, segment } of graph.get(id)!) {
      const cost = costs.get(to)!;
      const next = previous + cost;
      if (next >= (dist.get(to) ?? Infinity)) continue;
      dist.set(to, next);
      parent.set(to, { from: id, segment });
      queue.set(cost === 0 ? --head : tail++, to);
    }
  }
  return (target: string): Route | null => {
    const points = dist.get(target);
    if (points === undefined) return null;
    const nodes = [target], segments = [];
    let step = parent.get(target);
    while (step) {
      nodes.push(step.from);
      segments.push(step.segment);
      step = parent.get(step.from);
    }
    return { points, nodes: nodes.reverse(), segments: segments.reverse() };
  };
}
