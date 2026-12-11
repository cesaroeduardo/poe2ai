/** 1.0 multi-choice nodes list their options inline instead of as separate option nodes. */
export type TreeVariantEffect = {
  effect?: number;
  stats?: string[];
  grantedSkill?: { name?: string; typeLine?: string; baseType?: string };
};
export type TreeEdge = { from: number | string; to: number | string; orbitX?: number; orbitY?: number };
type EdgeSource = {
  id: string;
  out?: Array<number | string>;
  connections?: Array<{ to: number | string; orbitX?: number; orbitY?: number }>;
};

export const tidyTreeStat = (stat: string) =>
  stat.replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g, (_m, id: string, label?: string) => label || id);

/**
 * 1.0 exports dropped the top-level edge list. Arcs live in each node's `connections`
 * (orbit centre included); every other link is a straight line from `out`.
 * Arcs come first so the caller's de-duplication keeps the curved version.
 */
export function treeEdgesFromNodes(points: EdgeSource[]): TreeEdge[] {
  const arcs = points.flatMap(n => (n.connections ?? []).map(c => ({ from: n.id, to: c.to, orbitX: c.orbitX, orbitY: c.orbitY })));
  return [...arcs, ...points.flatMap(n => (n.out ?? []).map(id => ({ from: n.id, to: id })))];
}

export function variantEffectLabels(node: { variantEffects?: TreeVariantEffect[] }): string[] {
  return (node.variantEffects ?? []).map(effect => {
    const skill = effect.grantedSkill?.typeLine || effect.grantedSkill?.name || effect.grantedSkill?.baseType;
    const stats = (effect.stats ?? []).map(tidyTreeStat).join(" · ");
    return [skill && `Concede ${skill}`, stats].filter(Boolean).join(": ");
  }).filter(Boolean);
}
