import type { StoredGggConnection } from "./client";

export function isMockMode(): boolean {
  return process.env.MOCK_GGG_DATA === "true";
}

export const MOCK_SESSION_COOKIE = "poe2-mock-session";

export const MOCK_USER = {
  id: "mock-user-id",
  email: "mock@exile.poe2",
  app_metadata: {},
  user_metadata: {},
  aud: "authenticated",
  created_at: new Date().toISOString()
};

export const MOCK_ACCESS_TOKEN = "mock-ggg-access-token";

export const MOCK_CONNECTION: StoredGggConnection = {
  id: "mock-connection-id",
  user_id: "mock-user-id",
  access_token_encrypted: "mock-encrypted-placeholder",
  refresh_token_encrypted: null,
  expires_at: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
  scopes: ["account:profile", "account:characters"],
  ggg_account_name: "MockExile",
  ggg_account_id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  connected_at: new Date().toISOString()
};

export const MOCK_PROFILE = {
  uuid: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  name: "MockExile",
  locale: "en_US",
  twitch: null
};

export const MOCK_CHARACTERS = {
  characters: [
    {
      id: "a".repeat(64),
      name: "InvokerMock",
      realm: "poe2",
      class: "Monk",
      league: "Standard",
      level: 82,
      experience: 2456789123
    },
    {
      id: "b".repeat(64),
      name: "TitanMock",
      realm: "poe2",
      class: "Warrior",
      league: "Standard",
      level: 71,
      experience: 987654321
    }
  ]
};

function mockItem(
  id: string,
  name: string,
  typeLine: string,
  inventoryId: string,
  frameType: number,
  itemLevel: number,
  properties: { name: string; values: [string, number][] }[],
  implicitMods: string[],
  explicitMods: string[],
  requirements: { name: string; values: [string, number][] }[] = []
) {
  return {
    id,
    name,
    typeLine,
    baseType: typeLine,
    identified: true,
    itemLevel,
    frameType,
    realm: "poe2",
    inventoryId,
    requirements,
    properties,
    implicitMods,
    explicitMods,
    gemSockets: []
  };
}

const INVOKER_EQUIPMENT = [
  mockItem(
    "mock-weapon-01",
    "Crackling Vaal Staff",
    "Vaal Staff",
    "Weapon",
    2,
    80,
    [
      { name: "Two Handed Staff", values: [] },
      { name: "Physical Damage", values: [["28-57", 1]] },
      { name: "Lightning Damage", values: [["14-112", 4]] },
      { name: "Critical Hit Chance", values: [["7.50%", 0]] },
      { name: "Attacks per Second", values: [["1.25", 0]] }
    ],
    ["14% increased Lightning Damage"],
    [
      "+42 to Intelligence",
      "28% increased Spell Damage",
      "Adds 14 to 112 Lightning Damage to Spells",
      "+45 to maximum Mana",
      "21% increased Critical Hit Chance for Spells"
    ],
    [
      { name: "Level", values: [["68", 0]] },
      { name: "Str", values: [["63", 0]] },
      { name: "Int", values: [["63", 0]] }
    ]
  ),
  mockItem(
    "mock-helm-01",
    "Crackling Circlet",
    "Phrecia Circlet",
    "Helm",
    2,
    75,
    [{ name: "Energy Shield", values: [["148", 1]] }],
    [],
    [
      "+78 to maximum Life",
      "+55 to maximum Mana",
      "30% increased Lightning Damage",
      "15% increased Cast Speed",
      "+47 to Intelligence"
    ],
    [
      { name: "Level", values: [["60", 0]] },
      { name: "Int", values: [["144", 0]] }
    ]
  ),
  mockItem(
    "mock-body-01",
    "Serpent Scale Vestment",
    "Occultist's Vestment",
    "BodyArmour",
    2,
    83,
    [{ name: "Energy Shield", values: [["312", 1]] }],
    [],
    [
      "+98 to maximum Life",
      "+80 to maximum Energy Shield",
      "24% increased maximum Energy Shield",
      "Resistances are not Lowered by Exposure",
      "12% reduced Mana Cost of Skills"
    ],
    [
      { name: "Level", values: [["62", 0]] },
      { name: "Int", values: [["180", 0]] }
    ]
  ),
  mockItem(
    "mock-gloves-01",
    "Tempest Grips",
    "Conjurer Gloves",
    "Gloves",
    2,
    78,
    [{ name: "Energy Shield", values: [["89", 1]] }],
    [],
    [
      "+62 to maximum Life",
      "+24 to Intelligence",
      "Adds 5 to 78 Lightning Damage to Spells",
      "18% increased Cast Speed",
      "20% chance to Shock enemies on Hit"
    ],
    [
      { name: "Level", values: [["56", 0]] },
      { name: "Int", values: [["95", 0]] }
    ]
  ),
  mockItem(
    "mock-boots-01",
    "Wanderer's Treads",
    "Scholar Boots",
    "Boots",
    2,
    74,
    [
      { name: "Energy Shield", values: [["76", 1]] },
      { name: "Movement Speed", values: [["27%", 0]] }
    ],
    [],
    [
      "+68 to maximum Life",
      "+35 to maximum Mana",
      "+42% to Lightning Resistance",
      "+39% to Cold Resistance",
      "27% increased Movement Speed"
    ],
    [
      { name: "Level", values: [["50", 0]] },
      { name: "Int", values: [["68", 0]] }
    ]
  ),
  mockItem(
    "mock-amulet-01",
    "Storm Eye",
    "Jade Amulet",
    "Amulet",
    2,
    80,
    [],
    ["+28 to Dexterity"],
    [
      "+65 to maximum Life",
      "+42 to Intelligence",
      "28% increased Lightning Damage",
      "Lightning Exposure you inflict applies at least -18% to Lightning Resistance",
      "Enemies Shocked by you have -10% to their Lightning Resistance"
    ]
  ),
  mockItem(
    "mock-ring1-01",
    "Crackling Band",
    "Diamond Ring",
    "Ring",
    2,
    76,
    [],
    ["22% increased Global Critical Hit Chance"],
    [
      "+54 to maximum Life",
      "+34 to maximum Mana",
      "Adds 1 to 32 Lightning Damage to Spells",
      "+38% to Lightning Resistance",
      "+31% to Cold Resistance"
    ]
  ),
  mockItem(
    "mock-ring2-01",
    "Flux Circle",
    "Coral Ring",
    "Ring2",
    2,
    72,
    [],
    ["+38 to maximum Life"],
    [
      "+48 to maximum Life",
      "+27 to Intelligence",
      "Adds 3 to 48 Lightning Damage to Spells",
      "+40% to Fire Resistance",
      "+35% to Lightning Resistance"
    ]
  ),
  mockItem(
    "mock-belt-01",
    "Titan Clasp",
    "Heavy Belt",
    "Belt",
    2,
    77,
    [],
    ["+38 to Strength"],
    [
      "+88 to maximum Life",
      "+45 to maximum Mana",
      "+42% to Fire Resistance",
      "+38% to Lightning Resistance",
      "24% increased Flask Effect Duration"
    ]
  )
];

const MOCK_SKILLS = [
  {
    id: "mock-skill-01",
    name: "",
    typeLine: "Tempest Flurry",
    baseType: "Tempest Flurry",
    identified: true,
    itemLevel: 82,
    frameType: 4,
    realm: "poe2",
    inventoryId: "Skills",
    gemSkill: "Tempest Flurry",
    gemSockets: [{ socketType: "gem" }, { socketType: "gem" }, { socketType: "gem" }],
    properties: [
      { name: "Level", values: [["19", 0]] },
      { name: "Quality", values: [["+23%", 1]] }
    ],
    explicitMods: ["Deals 240.4 to 360.6 Physical Damage", "70% of Physical Damage converted to Lightning"],
    implicitMods: []
  }
];

type MockCharacter = {
  id: string;
  name: string;
  realm: string;
  class: string;
  league: string;
  level: number;
  experience: number;
  equipment: ReturnType<typeof mockItem>[];
  jewels: unknown[];
  skills: unknown[];
  passives: unknown;
  metadata: unknown;
};

export const MOCK_CHARACTER_EQUIPMENT: Record<string, { character: MockCharacter }> = {
  InvokerMock: {
    character: {
      id: "a".repeat(64),
      name: "InvokerMock",
      realm: "poe2",
      class: "Monk",
      league: "Standard",
      level: 82,
      experience: 2456789123,
      equipment: INVOKER_EQUIPMENT,
      jewels: [],
      skills: MOCK_SKILLS,
      passives: {
        set1: {
          hashes: [12345, 23456, 34567, 45678, 56789, 67890, 78901, 89012],
          hashesEx: [98765, 87654],
          mastery: {},
          items: []
        }
      },
      metadata: { version: "poe2" }
    }
  }
};

export function getMockCharacterEquipment(characterName: string) {
  return (
    MOCK_CHARACTER_EQUIPMENT[characterName] ?? {
      character: {
        ...MOCK_CHARACTER_EQUIPMENT.InvokerMock.character,
        name: characterName
      }
    }
  );
}
