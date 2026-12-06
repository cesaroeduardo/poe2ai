const ALIASES: Record<string, string[]> = {
  vida: ["life"], dano: ["damage"], ataque: ["attack"], armadura: ["armour"], evasao: ["evasion"],
  resistencia: ["resistance"], fogo: ["fire"], frio: ["cold"], gelo: ["cold"], raio: ["lightning"],
  critico: ["critical", "crit"], velocidade: ["speed"], escudo: ["shield"], energia: ["energy"],
  recarga: ["recharge", "cooldown"], movimento: ["movement"], espirito: ["spirit"],
  forca: ["strength"], destreza: ["dexterity"], inteligencia: ["intelligence"]
};
const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function passiveSearchTerms(query: string): string[][] {
  return (normalize(query).match(/[\p{L}\p{N}]+/gu) ?? []).filter(word => !["de", "da", "do", "das", "dos"].includes(word)).map(word =>
    Object.hasOwn(ALIASES, word) ? [word, ...ALIASES[word]] : [word]);
}
export function makePassiveSearchIndex(name?: string, stats: string[] = []) {
  return normalize([name, ...stats].filter(Boolean).join(" "));
}
export function matchesPassive(terms: string[][], index: string) {
  return terms.length > 0 && terms.every(variants => variants.some(term => index.includes(term)));
}
