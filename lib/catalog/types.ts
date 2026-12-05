export const COMPANION_SLOTS = [
  "Weapon",
  "Offhand",
  "Weapon2",
  "Offhand2",
  "Helm",
  "BodyArmour",
  "Gloves",
  "Boots",
  "Amulet",
  "Ring",
  "Ring2",
  "Belt",
  "Flask",
  "Flask2",
  "Charm",
  "Charm2",
  "Charm3"
] as const;

export type CompanionSlot = (typeof COMPANION_SLOTS)[number];

export type CatalogArea = {
  areaId: string;
  act: number | null;
  nameEn: string;
  namePt: string | null;
  town: boolean;
  levelMin: number | null;
  levelMax: number | null;
};

export type CatalogReward = {
  quest?: string;
  items?: string;
  from?: string;
};

export type CatalogOptional = {
  text?: string;
  en?: string;
  items?: string;
  area?: string;
  reward?: CatalogReward;
};

export type CatalogGuideStep = {
  stepId: string;
  act: number;
  position: number;
  areaId: string;
  kind: string | null;
  titlePt: string | null;
  titleEn: string | null;
  targetAreaId: string | null;
  notes: {
    pt: string[];
    en: string[];
  };
  rewards: CatalogReward[];
  optionals?: CatalogOptional[];
};

export type CatalogBonus = {
  bonusId: string;
  act: number | null;
  areaId: string;
  category: string | null;
  title: string;
  titleEn?: string | null;
  how: string | null;
  howEn?: string | null;
  value: number | null;
  where?: string | null;
  options?: string[];
};

export type NormalizedCatalog = {
  sourceRepo: string;
  sourceCommit: string;
  counts: {
    areas: number;
    guideSteps: number;
    bonuses: number;
  };
  areas: CatalogArea[];
  guideSteps: CatalogGuideStep[];
  bonuses: CatalogBonus[];
};

export type GggProperty = {
  name: string;
  values: [string, number][];
};

export type GggItem = {
  id?: string;
  name: string;
  typeLine: string;
  baseType: string;
  identified: boolean;
  itemLevel?: number;
  frameType: number;
  realm: "poe2";
  inventoryId?: CompanionSlot;
  requirements: GggProperty[];
  properties: GggProperty[];
  implicitMods: string[];
  explicitMods: string[];
  runeMods: string[];
  enchantMods: string[];
  corrupted: boolean;
  mirrored?: boolean;
  gemSockets: { socketType: string }[];
};

export type ItemModDetail = {
  kind: string;
  origin?: string | null;
  name?: string;
  tier?: number;
  tags?: string;
  text: string;
  roll?: number;
};

export type ParseItemResult = {
  ok: true;
  gameLang: "en" | "pt";
  advanced: boolean;
  parsed: unknown;
  gggItem: GggItem;
  modDetails: ItemModDetail[];
  untranslatedLines: string[];
};
