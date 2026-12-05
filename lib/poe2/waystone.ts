/**
 * Path of Exile 2 Waystone / Map modifier risk checker (EN + PT-BR).
 * Flags rippy/dangerous modifiers and positive farming modifiers from Ctrl+Alt+C item text.
 */

export type WaystoneModSeverity = "danger" | "caution" | "good";

export type WaystoneFlag = {
  id: string;
  severity: WaystoneModSeverity;
  labelPt: string;
  labelEn: string;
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

type WaystoneRule = {
  id: string;
  severity: WaystoneModSeverity;
  labelPt: string;
  labelEn: string;
  reasonPt: string;
  pattern: RegExp;
};

const WAYSTONE_RULES: WaystoneRule[] = [
  {
    id: "minus-max-res",
    severity: "danger",
    labelPt: "Menos Resistência Máxima",
    labelEn: "Minus Maximum Resistances",
    reasonPt: "Aumenta drasticamente o dano elemental recebido.",
    pattern: /maximum player resistances|resist[êe]ncias m[áa]ximas dos jogadores/i
  },
  {
    id: "ele-pen",
    severity: "danger",
    labelPt: "Penetração Elemental",
    labelEn: "Elemental Penetration",
    reasonPt: "Monstros ignoram parte das suas resistências elementais.",
    pattern: /penetrates? .*elemental resistances|penetra .*resist[êe]ncias elementais/i
  },
  {
    id: "less-recovery",
    severity: "danger",
    labelPt: "Menor Taxa de Recuperação",
    labelEn: "Less Recovery Rate",
    reasonPt: "Reduz regeneração e recuperação de Vida e Escudo de Energia.",
    pattern: /less recovery rate of life|menor taxa de recupera[çc][ãa]o/i
  },
  {
    id: "crit-multi",
    severity: "danger",
    labelPt: "Crítico Letal de Monstros",
    labelEn: "Monster Critical Strikes",
    reasonPt: "Risco alto de one-shot por golpes críticos.",
    pattern: /monsters have .*critical (hit chance|damage bonus)|monstros t[êe]m .*cr[íi]tic/i
  },
  {
    id: "extra-damage",
    severity: "caution",
    labelPt: "Dano Elemental/Caos Extra",
    labelEn: "Monsters Gain Extra Damage",
    reasonPt: "Monstros ganham dano adicional elemental ou de caos.",
    pattern: /gain \d+% of damage as extra|ganham \d+% do dano como dano extra/i
  },
  {
    id: "curses",
    severity: "caution",
    labelPt: "Jogadores Amaldiçoados",
    labelEn: "Players are Cursed",
    reasonPt: "Temporal Chains, Elemental Weakness ou Enfeeble ativos na área.",
    pattern: /players are cursed with|jogadores s[ãa]o amaldi[çc]oados/i
  },
  {
    id: "monster-speed",
    severity: "caution",
    labelPt: "Velocidade de Monstros",
    labelEn: "Increased Monster Speed",
    reasonPt: "Monstros atacam, conjuram e se movem mais rápido.",
    pattern: /increased monster (movement|attack|cast) speed|velocidade de (movimento|ataque|conjura[çc][ãa]o) dos monstros/i
  },
  {
    id: "ground-effects",
    severity: "caution",
    labelPt: "Solo com Dano/Debuff",
    labelEn: "Patch of Burning/Chilled/Shocked Ground",
    reasonPt: "Áreas de solo em chamas, congelante ou eletrizado.",
    pattern: /(burning|chilled|shocked|ignited) ground|solo (em chamas|congelante|eletrizado)/i
  },
  {
    id: "good-rarity",
    severity: "good",
    labelPt: "Mais Raridade / Quantidade",
    labelEn: "Increased Rarity / Quantity",
    reasonPt: "Melhora o retorno de loot do mapa.",
    pattern: /(more|increased) (rarity|quantity) of items|(mais|aumento de) (raridade|quantidade) de itens/i
  },
  {
    id: "good-packsize",
    severity: "good",
    labelPt: "Mais Pack Size / Monstros Raros",
    labelEn: "Pack Size / Rare Monsters",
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
      summaryPt: "O texto informado não parece ser uma Waystone (Pedra-guia) do Path of Exile 2."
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
          labelEn: rule.labelEn,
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
      ? `Atenção: ${dangerMods.length} mod(s) perigoso(s) detectado(s)${tier ? ` na Waystone T${tier}` : ""}.`
      : riskLevel === "caution"
        ? `Cuidado moderado: ${cautionMods.length} mod(s) de atenção${tier ? ` na Waystone T${tier}` : ""}.`
        : `Waystone${tier ? ` T${tier}` : ""} segura para rodar (${goodMods.length} bônus de farm).`;

  return {
    isWaystone: true,
    tier,
    riskLevel,
    dangerMods,
    cautionMods,
    goodMods,
    summaryPt
  };
}
