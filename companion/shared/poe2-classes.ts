const CDN = "https://cdn.poe2db.tw/image/Art/2DArt/UIImages/Common";
const CLASS_PORTRAITS = "./class-portraits";

export type Poe2ClassInfo = {
  id: string;
  nameEn: string;
  namePt: string;
  attr: "Str" | "Dex" | "Int" | "Str/Dex" | "Str/Int" | "Dex/Int";
  accent: string;
  portraitUrl: string;
  ascendancies: string[];
  /** Alternate published spellings that should resolve to this class, but are not shown in pickers. */
  ascendancyAliases?: string[];
  ascendancyPortraits: Record<string, string>;
};

export const POE2_CLASSES: Poe2ClassInfo[] = [
  {
    id: "Warrior",
    nameEn: "Warrior",
    namePt: "Guerreiro",
    attr: "Str",
    accent: "#ff5a2e",
    portraitUrl: `${CDN}/IconStrFourb.webp`,
    ascendancies: ["Titan", "Warbringer", "Smith of Kitava"],
    ascendancyPortraits: {
      Titan: `${CDN}/IconStrFourb_Warrior1.webp`,
      Warbringer: `${CDN}/IconStrFourb_Warrior2.webp`,
      "Smith of Kitava": `${CDN}/IconStrFourb_Warrior3.webp`
    }
  },
  {
    id: "Monk",
    nameEn: "Monk",
    namePt: "Monge",
    attr: "Dex/Int",
    accent: "#ffb066",
    portraitUrl: `${CDN}/IconDexIntFourb.webp`,
    ascendancies: ["Invoker", "Acolyte of Chayula", "Martial Artist"],
    ascendancyPortraits: {
      "Martial Artist": `${CDN}/IconDexIntFourb_Monk1.webp`,
      Invoker: `${CDN}/IconDexIntFourb_Monk2.webp`,
      "Acolyte of Chayula": `${CDN}/IconDexIntFourb_Monk3.webp`
    }
  },
  {
    id: "Mercenary",
    nameEn: "Mercenary",
    namePt: "Mercenário",
    attr: "Str/Dex",
    accent: "#d67839",
    portraitUrl: `${CDN}/IconStrDexFourb.webp`,
    ascendancies: ["Witchhunter", "Gemling Legionnaire", "Tactician"],
    ascendancyPortraits: {
      Tactician: `${CDN}/IconStrDexFourb_Mercenary1.webp`,
      Witchhunter: `${CDN}/IconStrDexFourb_Mercenary2.webp`,
      "Gemling Legionnaire": `${CDN}/IconStrDexFourb_Mercenary3.webp`
    }
  },
  {
    id: "Ranger",
    nameEn: "Ranger",
    namePt: "Patrulheira",
    attr: "Dex",
    accent: "#4ade80",
    portraitUrl: `${CDN}/IconDexFour.webp`,
    ascendancies: ["Deadeye", "Pathfinder"],
    ascendancyPortraits: {
      Deadeye: `${CDN}/IconDexFour_Ranger1.webp`,
      Pathfinder: `${CDN}/IconDexFour_Ranger3.webp`
    }
  },
  {
    id: "Sorceress",
    nameEn: "Sorceress",
    namePt: "Feiticeira",
    attr: "Int",
    accent: "#60a5fa",
    portraitUrl: `${CDN}/IconIntFourb.webp`,
    ascendancies: ["Stormweaver", "Chronomancer", "Disciple of Varashta"],
    ascendancyPortraits: {
      Stormweaver: `${CDN}/IconIntFourb_Sorceress1.webp`,
      Chronomancer: `${CDN}/IconIntFourb_Sorceress2.webp`,
      "Disciple of Varashta": `${CDN}/IconIntFourb_Sorceress3.webp`
    }
  },
  {
    id: "Witch",
    nameEn: "Witch",
    namePt: "Bruxa",
    attr: "Int",
    accent: "#c084fc",
    portraitUrl: `${CDN}/IconIntFour.webp`,
    ascendancies: ["Infernalist", "Blood Mage", "Lich", "Abyssal Lich"],
    ascendancyPortraits: {
      Infernalist: `${CDN}/IconIntFour_Witch1.webp`,
      "Blood Mage": `${CDN}/IconIntFour_Witch2.webp`,
      Lich: `${CDN}/IconIntFour_Witch3.webp`,
      "Abyssal Lich": `${CDN}/IconIntFour_Witch3b.webp`
    }
  },
  {
    id: "Huntress",
    nameEn: "Huntress",
    namePt: "Caçadora",
    attr: "Dex",
    accent: "#facc15",
    portraitUrl: `${CDN}/IconDexFourb.webp`,
    ascendancies: ["Amazon", "Spirit Walker", "Ritualist"],
    ascendancyPortraits: {
      Amazon: `${CDN}/IconDexFourb_Huntress1.webp`,
      "Spirit Walker": `${CDN}/IconDexFourb_Huntress2.webp`,
      Ritualist: `${CDN}/IconDexFourb_Huntress3.webp`
    }
  },
  {
    id: "Druid",
    nameEn: "Druid",
    namePt: "Druida",
    attr: "Str/Int",
    accent: "#34d399",
    portraitUrl: `${CDN}/IconStrIntFourb.webp`,
    ascendancies: ["Oracle", "Shaman"],
    ascendancyPortraits: {
      Oracle: `${CDN}/IconStrIntFourb_Druid1.webp`,
      Shaman: `${CDN}/IconStrIntFourb_Druid2.webp`
    }
  },
  {
    id: "Duelist",
    nameEn: "Duelist",
    namePt: "Duelista",
    attr: "Str/Dex",
    accent: "#f87171",
    portraitUrl: `${CLASS_PORTRAITS}/duelist.jpg`,
    ascendancies: ["Knight", "Master of Arms"],
    ascendancyAliases: ["Master-at-Arms", "Master at Arms"],
    ascendancyPortraits: {
      Knight: `${CLASS_PORTRAITS}/knight.jpg`,
      "Master of Arms": `${CLASS_PORTRAITS}/master-at-arms.jpg`
    }
  },
  {
    id: "Shadow",
    nameEn: "Shadow",
    namePt: "Sombra",
    attr: "Dex/Int",
    accent: "#818cf8",
    portraitUrl: `${CLASS_PORTRAITS}/shadow.jpg`,
    ascendancies: ["Assassin", "Infiltrator"],
    ascendancyPortraits: {
      Assassin: `${CLASS_PORTRAITS}/assassin.jpg`,
      Infiltrator: `${CLASS_PORTRAITS}/infiltrator.jpg`
    }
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
        c.ascendancies.some((a) => a.toLowerCase() === q) ||
        (c.ascendancyAliases ?? []).some((a) => a.toLowerCase() === q)
    ) ?? null
  );
}

export function getPoe2PortraitUrl(
  className: string | null | undefined,
  ascendancy?: string | null | undefined
): string | null {
  const info = findPoe2Class(ascendancy) ?? findPoe2Class(className);
  if (!info) return null;
  if (ascendancy) {
    const normalize = (name: string) => name.trim().toLowerCase().replace(/master(?:-| )at(?:-| )arms/g, "master of arms");
    const ascKey = Object.keys(info.ascendancyPortraits).find((k) => normalize(k) === normalize(ascendancy));
    if (ascKey) return info.ascendancyPortraits[ascKey];
  }
  return info.portraitUrl;
}
