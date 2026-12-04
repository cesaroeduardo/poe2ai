export type Poe2ClassInfo = {
  id: string;
  nameEn: string;
  namePt: string;
  attr: "Str" | "Dex" | "Int" | "Str/Dex" | "Str/Int" | "Dex/Int";
  accent: string;
  ascendancies: string[];
};

export const POE2_CLASSES: Poe2ClassInfo[] = [
  {
    id: "Warrior",
    nameEn: "Warrior",
    namePt: "Guerreiro",
    attr: "Str",
    accent: "#ff5a2e",
    ascendancies: ["Titan", "Warbringer", "Smith of Kitava"]
  },
  {
    id: "Monk",
    nameEn: "Monk",
    namePt: "Monge",
    attr: "Dex/Int",
    accent: "#ffb066",
    ascendancies: ["Invoker", "Acolyte of Chayula"]
  },
  {
    id: "Mercenary",
    nameEn: "Mercenary",
    namePt: "Mercenário",
    attr: "Str/Dex",
    accent: "#d67839",
    ascendancies: ["Witchhunter", "Gemling Legionnaire", "Tactician"]
  },
  {
    id: "Ranger",
    nameEn: "Ranger",
    namePt: "Patrulheira",
    attr: "Dex",
    accent: "#4ade80",
    ascendancies: ["Deadeye", "Pathfinder"]
  },
  {
    id: "Sorceress",
    nameEn: "Sorceress",
    namePt: "Feiticeira",
    attr: "Int",
    accent: "#60a5fa",
    ascendancies: ["Stormweaver", "Chronomancer"]
  },
  {
    id: "Witch",
    nameEn: "Witch",
    namePt: "Bruxa",
    attr: "Int",
    accent: "#c084fc",
    ascendancies: ["Infernalist", "Blood Mage", "Lich"]
  },
  {
    id: "Huntress",
    nameEn: "Huntress",
    namePt: "Caçadora",
    attr: "Dex",
    accent: "#facc15",
    ascendancies: ["Amazon", "Ritualist"]
  },
  {
    id: "Druid",
    nameEn: "Druid",
    namePt: "Druida",
    attr: "Str/Int",
    accent: "#34d399",
    ascendancies: ["Shaman", "Oracle"]
  }
];

export function findPoe2Class(name: string | null | undefined): Poe2ClassInfo | null {
  if (!name) return null;
  const q = name.trim().toLowerCase();
  return (
    POE2_CLASSES.find(
      (c) =>
        c.id.toLowerCase() === q ||
        c.nameEn.toLowerCase() === q ||
        c.namePt.toLowerCase() === q ||
        c.ascendancies.some((a) => a.toLowerCase() === q)
    ) ?? null
  );
}
