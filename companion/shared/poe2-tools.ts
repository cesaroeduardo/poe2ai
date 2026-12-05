export const POE2_REGEX_LIMIT = 250;

export type RegexPreset = {
  id: string;
  category: "vendor" | "waystone" | "stash";
  namePt: string;
  descPt: string;
  en: string;
  pt: string;
};

export const POE2_REGEX_PRESETS: RegexPreset[] = [
  {
    id: "boots-ms",
    category: "vendor",
    namePt: "Botas com Velocidade de Movimento",
    descPt: "Botas com Movement Speed nos vendedores da campanha.",
    en: '"s: boo" "movement speed"',
    pt: '"m: bo" "velocidade de movimento"'
  },
  {
    id: "elem-res",
    category: "vendor",
    namePt: "Resistências Elementais",
    descPt: "Fogo, Gelo, Raio ou Todas as Resistências Elementais.",
    en: '"(fire|cold|lightning) res|all elemental res"',
    pt: '"resist.ncia a (fogo|gelo|raio)|todas as resist"'
  },
  {
    id: "chaos-res",
    category: "vendor",
    namePt: "Resistência a Caos",
    descPt: "Equipamentos com resistência a caos.",
    en: '"chaos res"',
    pt: '"resist.ncia a caos"'
  },
  {
    id: "max-life",
    category: "vendor",
    namePt: "Vida Máxima",
    descPt: "Equipamentos com bônus de vida máxima.",
    en: '"to maximum life"',
    pt: '"vida m.xima"'
  },
  {
    id: "attack-weapon",
    category: "vendor",
    namePt: "Arma de Ataque (Dano + ASPD + Skill)",
    descPt: "Dano físico/elemental adicional, % físico, vel. de ataque ou +nível.",
    en: '"adds .* damage|increased physical|attack speed|level of all"',
    pt: '"adiciona .* dano|dano f.sico aumentado|velocidade de ataque|n.vel de todas"'
  },
  {
    id: "spell-weapon",
    category: "vendor",
    namePt: "Arma de Feitiço (Spell + Cast + Skill)",
    descPt: "Dano de feitiço, velocidade de conjuração ou +nível de habilidades.",
    en: '"spell damage|cast speed|level of all"',
    pt: '"dano de feiti.o|velocidade de conjura|n.vel de todas"'
  },
  {
    id: "waystone-safe",
    category: "waystone",
    namePt: "Waystones Seguras (sem mods letais)",
    descPt: "Exclui -res máxima, menos recuperação, penetração elemental e temporal chains.",
    en: '"!maximum player res|less recovery|penetrates|temporal chains"',
    pt: '"!resist.ncias m.ximas|menor taxa de recupera|penetra|correntes temporais"'
  },
  {
    id: "waystone-juice",
    category: "waystone",
    namePt: "Waystones com Raridade / Pack Size",
    descPt: "Destaca waystones com bônus de raridade, quantidade ou tamanho de grupos.",
    en: '"more rarity|more pack size|increased rare monsters"',
    pt: '"mais raridade|tamanho de grupos|monstros raros"'
  },
  {
    id: "stash-currency-socket",
    category: "stash",
    namePt: "Itens com Engastes / Qualidade",
    descPt: "Bom para desmontar no Salvage Bench por Artificer's / Scraps.",
    en: '"sockets:|quality:"',
    pt: '"engastes:|qualidade:"'
  }
];

export function buildCustomRegex(includeRaw: string, excludeRaw: string, matchAll: boolean) {
  const clean = (s: string) =>
    s
      .split(",")
      .map((p) => p.replace(/"/g, "").trim())
      .filter(Boolean);

  const parts: string[] = [];
  const inc = clean(includeRaw);
  const exc = clean(excludeRaw);

  if (inc.length > 0) {
    if (matchAll) {
      for (const t of inc) parts.push(`"${t}"`);
    } else {
      parts.push(`"${inc.join("|")}"`);
    }
  }
  if (exc.length > 0) {
    parts.push(`"!${exc.join("|")}"`);
  }
  const regex = parts.join(" ");
  return { regex, length: regex.length, withinLimit: regex.length <= POE2_REGEX_LIMIT };
}

export type WaystoneFlag = {
  id: string;
  severity: "danger" | "caution" | "good";
  labelPt: string;
  reasonPt: string;
  matchedLine: string;
};

export type WaystoneCheckResult = {
  isWaystone: boolean;
  tier: number | null;
  riskLevel: "safe" | "caution" | "danger";
  dangerMods: WaystoneFlag[];
  cautionMods: WaystoneFlag[];
  goodMods: WaystoneFlag[];
  summaryPt: string;
};

const WAYSTONE_RULES: Array<{
  id: string;
  severity: "danger" | "caution" | "good";
  labelPt: string;
  reasonPt: string;
  pattern: RegExp;
}> = [
  {
    id: "minus-max-res",
    severity: "danger",
    labelPt: "Menos Resistência Máxima",
    reasonPt: "Aumenta drasticamente o dano elemental recebido.",
    pattern: /maximum player resistances|resist[êe]ncias m[áa]ximas dos jogadores/i
  },
  {
    id: "ele-pen",
    severity: "danger",
    labelPt: "Penetração Elemental",
    reasonPt: "Monstros ignoram parte das suas resistências elementais.",
    pattern: /penetrates? .*elemental resistances|penetra .*resist[êe]ncias elementais/i
  },
  {
    id: "less-recovery",
    severity: "danger",
    labelPt: "Menor Taxa de Recuperação",
    reasonPt: "Reduz regeneração e recuperação de Vida e Escudo de Energia.",
    pattern: /less recovery rate of life|menor taxa de recupera[çc][ãa]o/i
  },
  {
    id: "crit-multi",
    severity: "danger",
    labelPt: "Crítico Letal de Monstros",
    reasonPt: "Risco alto de one-shot por golpes críticos.",
    pattern: /monsters have .*critical (hit chance|damage bonus)|monstros t[êe]m .*cr[íi]tic/i
  },
  {
    id: "extra-damage",
    severity: "caution",
    labelPt: "Dano Elemental/Caos Extra",
    reasonPt: "Monstros ganham dano adicional elemental ou de caos.",
    pattern: /gain \d+% of damage as extra|ganham \d+% do dano como dano extra/i
  },
  {
    id: "curses",
    severity: "caution",
    labelPt: "Jogadores Amaldiçoados",
    reasonPt: "Temporal Chains, Elemental Weakness ou Enfeeble ativos na área.",
    pattern: /players are cursed with|jogadores s[ãa]o amaldi[çc]oados/i
  },
  {
    id: "monster-speed",
    severity: "caution",
    labelPt: "Velocidade de Monstros",
    reasonPt: "Monstros atacam, conjuram e se movem mais rápido.",
    pattern: /increased monster (movement|attack|cast) speed|velocidade de (movimento|ataque|conjura[çc][ãa]o) dos monstros/i
  },
  {
    id: "ground-effects",
    severity: "caution",
    labelPt: "Solo com Dano/Debuff",
    reasonPt: "Áreas de solo em chamas, congelante ou eletrizado.",
    pattern: /(burning|chilled|shocked|ignited) ground|solo (em chamas|congelante|eletrizado)/i
  },
  {
    id: "good-rarity",
    severity: "good",
    labelPt: "Mais Raridade / Quantidade",
    reasonPt: "Melhora o retorno de loot do mapa.",
    pattern: /(more|increased) (rarity|quantity) of items|(mais|aumento de) (raridade|quantidade) de itens/i
  },
  {
    id: "good-packsize",
    severity: "good",
    labelPt: "Mais Pack Size / Monstros Raros",
    reasonPt: "Mais monstros e melhor sustain/farm no mapa.",
    pattern: /(pack size|rare monsters|more waystones)|(tamanho de grupos|monstros raros|mais pedras-guia)/i
  }
];

export function checkWaystoneText(rawText: string): WaystoneCheckResult {
  const text = rawText ?? "";
  const isWaystone = /item class:\s*waystones|classe do item:\s*pedras-guia|waystone tier:|n[íi]vel da pedra-guia:/i.test(
    text
  );
  const tierMatch = text.match(/(?:waystone tier|n[íi]vel da pedra-guia):\s*(\d+)/i);
  const tier = tierMatch ? Number.parseInt(tierMatch[1], 10) : null;

  if (!isWaystone) {
    return {
      isWaystone: false,
      tier: null,
      riskLevel: "safe",
      dangerMods: [],
      cautionMods: [],
      goodMods: [],
      summaryPt: "Não é uma Waystone."
    };
  }

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("{") && !l.startsWith("---"));

  const dangerMods: WaystoneFlag[] = [];
  const cautionMods: WaystoneFlag[] = [];
  const goodMods: WaystoneFlag[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    for (const rule of WAYSTONE_RULES) {
      if (seen.has(rule.id)) continue;
      if (rule.pattern.test(line)) {
        seen.add(rule.id);
        const flag: WaystoneFlag = {
          id: rule.id,
          severity: rule.severity,
          labelPt: rule.labelPt,
          reasonPt: rule.reasonPt,
          matchedLine: line
        };
        if (rule.severity === "danger") dangerMods.push(flag);
        else if (rule.severity === "caution") cautionMods.push(flag);
        else goodMods.push(flag);
      }
    }
  }

  const riskLevel: WaystoneCheckResult["riskLevel"] =
    dangerMods.length > 0 ? "danger" : cautionMods.length >= 2 ? "caution" : "safe";

  const summaryPt =
    riskLevel === "danger"
      ? `Perigo: ${dangerMods.length} mod(s) letal(is)${tier ? ` na Waystone T${tier}` : ""}`
      : riskLevel === "caution"
        ? `Cuidado: ${cautionMods.length} mod(s) de atenção${tier ? ` na Waystone T${tier}` : ""}`
        : `Waystone${tier ? ` T${tier}` : ""} segura (${goodMods.length} bônus de farm)`;

  return { isWaystone: true, tier, riskLevel, dangerMods, cautionMods, goodMods, summaryPt };
}
