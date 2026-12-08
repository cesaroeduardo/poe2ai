const CDN = "https://cdn.poe2db.tw/image/Art/2DArt/UIImages/Common";
const CLASS_ART = "https://cdn.poe2db.tw/image/Art/2DArt/BaseClassIllustrations";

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
      "Smith of Kitava": `${CDN}/IconStrFourb_Warrior3.webp`,
    },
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
      "Acolyte of Chayula": `${CDN}/IconDexIntFourb_Monk3.webp`,
    },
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
      "Gemling Legionnaire": `${CDN}/IconStrDexFourb_Mercenary3.webp`,
    },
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
      Pathfinder: `${CDN}/IconDexFour_Ranger3.webp`,
    },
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
      "Disciple of Varashta": `${CDN}/IconIntFourb_Sorceress3.webp`,
    },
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
      "Abyssal Lich": `${CDN}/IconIntFour_Witch3b.webp`,
    },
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
      Ritualist: `${CDN}/IconDexFourb_Huntress3.webp`,
    },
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
      Shaman: `${CDN}/IconStrIntFourb_Druid2.webp`,
    },
  },
  {
    id: "Duelist",
    nameEn: "Duelist",
    namePt: "Duelista",
    attr: "Str/Dex",
    accent: "#f87171",
    portraitUrl: `${CLASS_ART}/DuelistBaseIllustration.webp`,
    ascendancies: ["Knight", "Master of Arms"],
    // TODO(art): KnightAscendancy.webp and MasterOfArmsAscendancy.webp are not on the CDN.
    // IconStrDexFour.webp is still the unknown-character silhouette, so the class uses the
    // published base illustration. GGG's 11 Nov 2026 press release names the second
    // ascendancy Master of Arms; poe2db also spells it Master-at-Arms and Master at Arms.
    ascendancyAliases: ["Master-at-Arms", "Master at Arms"],
    ascendancyPortraits: {},
  },
  {
    id: "Shadow",
    nameEn: "Shadow",
    namePt: "Sombra",
    attr: "Dex/Int",
    accent: "#818cf8",
    portraitUrl: `${CLASS_ART}/ShadowBaseIllustration.webp`,
    ascendancies: ["Assassin", "Infiltrator"],
    // TODO(art): AssassinAscendancy.webp and InfiltratorAscendancy.webp are not on the CDN.
    // IconDexIntFour.webp is still the unknown-character silhouette. Infiltrator is an
    // ascendancy of Shadow, not a base class.
    ascendancyPortraits: {},
  },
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
        (c.ascendancyAliases ?? []).some((a) => a.toLowerCase() === q),
    ) ?? null
  );
}

export function getPoe2PortraitUrl(
  className: string | null | undefined,
  ascendancy?: string | null | undefined,
): string | null {
  const info = findPoe2Class(ascendancy) ?? findPoe2Class(className);
  if (!info) return null;

  const lookup = ascendancy || className;
  if (lookup) {
    const ascKey = Object.keys(info.ascendancyPortraits).find(
      (k) => k.toLowerCase() === lookup.trim().toLowerCase(),
    );
    if (ascKey) return info.ascendancyPortraits[ascKey];
  }
  return info.portraitUrl;
}
