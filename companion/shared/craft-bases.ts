import iconCatalog from "./item-icons.json";
import namesPt from "../vendor/guia/names-pt.json";
import type { CraftItemState } from "./craft-sim";

type Category = CraftItemState["category"];
export type CraftBase = { name: string; namePt: string; group: string; category: Category | null };
type SearchEntry = { base: CraftBase; aliases: string[] };

export function normalizeBaseQuery(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

function classify(path: string): Pick<CraftBase, "group" | "category"> | null {
  const [, family, kind] = path.match(/\/2DItems\/([^/]+)\/([^/]+)/) ?? [];
  if (family === "Weapons" || (family === "Offhand" && kind === "Talismans")) return { group: "Armas", category: "weapon" };
  if (family === "Armours" && kind === "Boots") return { group: "Botas", category: "boots" };
  if (family === "Armours" || (family === "Offhand" && ["Shields", "Foci"].includes(kind))) {
    return { group: ({ BodyArmours: "Armaduras", Gloves: "Luvas", Helmets: "Elmos", Shields: "Escudos", Foci: "Focos" } as Record<string, string>)[kind] ?? "Armaduras", category: "armour" };
  }
  const jewellery: Record<string, string> = { Rings: "Anéis", Amulets: "Amuletos", Belts: "Cintos" };
  if (jewellery[family]) return { group: jewellery[family], category: "jewellery" };
  const unsupported: Record<string, string> = { Quivers: "Aljavas", Flasks: "Frascos", Charms: "Amuletos de proteção", Jewels: "Joias", Relics: "Relíquias" };
  return unsupported[family] ? { group: unsupported[family], category: null } : null;
}

const art = iconCatalog.bases as Record<string, string>;
const entries: SearchEntry[] = [];
for (const [name, namePt] of Object.entries(namesPt.bases)) {
  if (/^[/\[]|\bpiece$|^ring$/i.test(name)) continue;
  const path = art[name.toLowerCase()];
  if (!path) continue;
  const itemClass = classify(path);
  if (!itemClass) continue;
  entries.push({
    base: { name, namePt, ...itemClass },
    aliases: [name, namePt, itemClass.group].map(normalizeBaseQuery)
  });
}
entries.sort((a, b) => a.base.namePt.localeCompare(b.base.namePt, "pt-BR"));
const suggested = ["Laced Boots", "Dualstring Bow", "Breach Ring", "Hexer's Robe", "Rawhide Belt", "Crimson Amulet"];
const suggestedBases = suggested.flatMap(name => entries.find(e => e.base.name === name)?.base ?? []);

export function searchCraftBases(query: string, limit = 12): CraftBase[] {
  const needle = normalizeBaseQuery(query);
  if (!needle) return suggestedBases.slice(0, limit);
  const tokens = needle.split(" ");
  return entries.flatMap(({ base, aliases }) => {
    const rank = aliases.some(a => a === needle) ? 0
      : aliases.some(a => a.startsWith(needle)) ? 1
      : aliases.some(a => a.includes(needle)) ? 2
      : tokens.every(token => aliases.some(a => a.includes(token))) ? 3 : -1;
    return rank >= 0 ? [{ base, rank }] : [];
  }).sort((a, b) => a.rank - b.rank).slice(0, limit).map(({ base }) => base);
}
