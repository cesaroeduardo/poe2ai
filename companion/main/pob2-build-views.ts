import type { PobPassiveSpec, PobSkillSet } from "../shared/dotbuild";

function decodeXml(value: string) {
  const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
  return value.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(amp|lt|gt|quot|apos));/gi, (match, decimal, hex, named) => {
    if (named) return entities[named.toLowerCase()];
    const scalar = Number.parseInt(hex ?? decimal, hex ? 16 : 10);
    return scalar > 0 && scalar <= 0x10ffff && !(scalar >= 0xd800 && scalar <= 0xdfff)
      ? String.fromCodePoint(scalar) : match;
  });
}

function attrs(text: string) {
  return Object.fromEntries([...text.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)]
    .map(match => [match[1], decodeXml(match[2] ?? match[3])]));
}

function positive(value?: string) {
  return /^\d+$/.test(value ?? "") && Number.isSafeInteger(Number(value)) ? Number(value) : undefined;
}

function section(xml: string, name: "Tree" | "Skills") {
  const match = xml.match(new RegExp(`<${name}\\b([^>]*)>([\\s\\S]*?)<\\/${name}>`, "i"));
  return match ? { attrs: attrs(match[1]), body: match[2] } : null;
}

export function parsePobBuildViews(xml: string) {
  const tree = section(xml, "Tree");
  const passiveSpecs: PobPassiveSpec[] = [...(tree?.body ?? xml).matchAll(/<Spec\b([^>]*)>/gi)].slice(0, 30).map((entry, index) => {
    const spec = attrs(entry[1]);
    return {
      title: spec.title || `Árvore ${index + 1}`,
      version: spec.treeVersion ?? null,
      ascendancyId: spec.ascendancyInternalId,
      nodes: [...new Set((spec.nodes ?? "").split(",").map(s => positive(s.trim())).filter((n): n is number => Boolean(n)))].slice(0, 4000)
    };
  });

  const skills = section(xml, "Skills");
  const sets = [...(skills?.body ?? "").matchAll(/<SkillSet\b([^>]*)>([\s\S]*?)<\/SkillSet>/gi)];
  const groups = (text: string): PobSkillSet["groups"] =>
    [...text.matchAll(/<Skill\b([^>]*)>([\s\S]*?)<\/Skill>/gi)].slice(0, 50).flatMap((match) => {
      const skill = attrs(match[1]);
      if (skill.removed === "true") return [];
      const gems = [...match[2].matchAll(/<Gem\b([^>]*)>/gi)].slice(0, 25).flatMap((entry) => {
        const gem = attrs(entry[1]);
        return gem.nameSpec ? [{
          name: gem.nameSpec, level: positive(gem.level), quality: positive(gem.quality),
          enabled: gem.enabled !== "false"
        }] : [];
      });
      return gems.length ? [{ label: skill.label || gems[0].name, enabled: skill.enabled !== "false", gems }] : [];
    });

  const skillSets: PobSkillSet[] = sets.length
    ? sets.slice(0, 30).map((match, index) => {
      const set = attrs(match[1]);
      return { id: set.id || String(index + 1), title: set.title || `Conjunto ${index + 1}`, groups: groups(match[2]) };
    })
    : skills ? [{ id: "1", title: "Gemas da build", groups: groups(skills.body) }] : [];

  return {
    passiveSpecs,
    activePassiveSpec: Math.min(Math.max(0, (positive(tree?.attrs.activeSpec) ?? 1) - 1), Math.max(0, passiveSpecs.length - 1)),
    skillSets: skillSets.filter(set => set.groups.length > 0),
    activeSkillSet: skills?.attrs.activeSkillSet ?? skillSets[0]?.id
  };
}
