/**
 * Path of Exile 2 vendor/stash/waystone regex generator & presets (EN + PT-BR).
 * Presets inspired by Guia do Exilado (MIT).
 * PoE2 search limit: 250 characters; space = AND; "a|b" = OR; "!a|b" = NOT.
 */

export const POE2_REGEX_LIMIT = 250;

export type RegexPreset = {
  id: string;
  category: "vendor" | "waystone" | "stash";
  namePt: string;
  nameEn: string;
  descPt: string;
  descEn: string;
  en: string;
  pt: string;
};

export const POE2_REGEX_PRESETS: RegexPreset[] = [
  {
    id: "boots-ms",
    category: "vendor",
    namePt: "Botas com Velocidade de Movimento",
    nameEn: "Boots with Movement Speed",
    descPt: "Encontra botas com Movement Speed nos vendedores da campanha.",
    descEn: "Highlights boots with movement speed at campaign vendors.",
    en: '"s: boo" "movement speed"',
    pt: '"m: bo" "velocidade de movimento"'
  },
  {
    id: "elem-res",
    category: "vendor",
    namePt: "Resistências Elementais",
    nameEn: "Elemental Resistances",
    descPt: "Fogo, Gelo, Raio ou Todas as Resistências Elementais.",
    descEn: "Fire, Cold, Lightning, or All Elemental Resistances.",
    en: '"(fire|cold|lightning) res|all elemental res"',
    pt: '"resist.ncia a (fogo|gelo|raio)|todas as resist"'
  },
  {
    id: "chaos-res",
    category: "vendor",
    namePt: "Resistência a Caos",
    nameEn: "Chaos Resistance",
    descPt: "Itens com resistência a caos.",
    descEn: "Gear with chaos resistance.",
    en: '"chaos res"',
    pt: '"resist.ncia a caos"'
  },
  {
    id: "max-life",
    category: "vendor",
    namePt: "Vida Máxima",
    nameEn: "Maximum Life",
    descPt: "Equipamentos com bônus de vida máxima.",
    descEn: "Gear with maximum life.",
    en: '"to maximum life"',
    pt: '"vida m.xima"'
  },
  {
    id: "attack-weapon",
    category: "vendor",
    namePt: "Arma de Ataque (Dano + ASPD + Skill)",
    nameEn: "Attack Weapon (Damage + ASPD + Skill)",
    descPt: "Dano físico/elemental adicional, % físico, vel. de ataque ou +nível.",
    descEn: "Added phys/ele damage, % physical, attack speed, or +level of skills.",
    en: '"adds .* damage|increased physical|attack speed|level of all"',
    pt: '"adiciona .* dano|dano f.sico aumentado|velocidade de ataque|n.vel de todas"'
  },
  {
    id: "spell-weapon",
    category: "vendor",
    namePt: "Arma de Feitiço (Spell + Cast + Skill)",
    nameEn: "Spell Weapon (Spell + Cast + Skill)",
    descPt: "Dano de feitiço, velocidade de conjuração ou +nível de habilidades.",
    descEn: "Spell damage, cast speed, or +level of skills.",
    en: '"spell damage|cast speed|level of all"',
    pt: '"dano de feiti.o|velocidade de conjura|n.vel de todas"'
  },
  {
    id: "waystone-safe",
    category: "waystone",
    namePt: "Waystones Seguras (sem mods letais)",
    nameEn: "Safe Waystones (no rippy mods)",
    descPt: "Exclui -res máxima, menos recuperação, penetração elemental e temporal chains.",
    descEn: "Excludes -max res, less recovery, elemental penetration, and temporal chains.",
    en: '"!maximum player res|less recovery|penetrates|temporal chains"',
    pt: '"!resist.ncias m.ximas|menor taxa de recupera|penetra|correntes temporais"'
  },
  {
    id: "waystone-juice",
    category: "waystone",
    namePt: "Waystones com Raridade / Pack Size",
    nameEn: "Juiced Waystones (Rarity / Pack Size)",
    descPt: "Destaca waystones com bônus de raridade, quantidade ou tamanho de grupos.",
    descEn: "Highlights waystones with rarity, quantity, or pack size.",
    en: '"more rarity|more pack size|increased rare monsters"',
    pt: '"mais raridade|tamanho de grupos|monstros raros"'
  },
  {
    id: "stash-currency-socket",
    category: "stash",
    namePt: "Itens com Engastes / Qualidade",
    nameEn: "Socketed or Quality Gear",
    descPt: "Bom para desmontar no Salvage Bench por Artificer's / Scraps.",
    descEn: "Great for salvaging into Artificer's Orbs and Scraps.",
    en: '"sockets:|quality:"',
    pt: '"engastes:|qualidade:"'
  }
];

function sanitizeToken(raw: string): string {
  return raw.replace(/"/g, "").replace(/\s+/g, " ").trim();
}

export function buildPoe2Regex(input: {
  include?: string[];
  exclude?: string[];
  matchAllIncludes?: boolean;
  presetId?: string;
  lang?: "en" | "pt";
}): {
  regex: string;
  length: number;
  withinLimit: boolean;
  limit: number;
  presetUsed: string | null;
} {
  const lang = input.lang === "pt" ? "pt" : "en";
  const parts: string[] = [];
  let presetUsed: string | null = null;

  if (input.presetId) {
    const found = POE2_REGEX_PRESETS.find((p) => p.id === input.presetId);
    if (found) {
      presetUsed = found.id;
      parts.push(lang === "pt" ? found.pt : found.en);
    }
  }

  const includes = (input.include ?? []).map(sanitizeToken).filter(Boolean);
  if (includes.length > 0) {
    if (input.matchAllIncludes) {
      for (const term of includes) {
        parts.push(`"${term}"`);
      }
    } else {
      parts.push(`"${includes.join("|")}"`);
    }
  }

  const excludes = (input.exclude ?? []).map(sanitizeToken).filter(Boolean);
  if (excludes.length > 0) {
    parts.push(`"!${excludes.join("|")}"`);
  }

  const regex = parts.join(" ").trim();
  return {
    regex,
    length: regex.length,
    withinLimit: regex.length <= POE2_REGEX_LIMIT,
    limit: POE2_REGEX_LIMIT,
    presetUsed
  };
}
