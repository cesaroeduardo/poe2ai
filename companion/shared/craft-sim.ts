/**
 * Path of Exile 2 Craft Simulator (inspired by Craft of Exile).
 * Models PoE2 currency rules (e.g. Chaos removes 1 random mod and adds 1 new mod),
 * Essences, and Omens (Whittling, Dextral/Sinistral Exaltation) with real mod weights & iLvl tiers.
 */

export type CraftAffix = "prefix" | "suffix";

export type CraftModTier = {
  tier: number;
  minIlvl: number;
  minVal: number;
  maxVal: number;
  weight: number;
};

export type CraftModDef = {
  id: string;
  affix: CraftAffix;
  labelPt: string;
  labelEn: string;
  template: string;
  categories: Array<"weapon" | "armour" | "jewellery" | "boots" | "all">;
  tiers: CraftModTier[];
};

export type RolledCraftMod = {
  modId: string;
  affix: CraftAffix;
  tier: number;
  value: number;
  text: string;
  labelPt: string;
  origin?: "normal" | "essence" | "desecrated";
};

export type CraftItemState = {
  name: string;
  baseType: string;
  category: "weapon" | "armour" | "jewellery" | "boots";
  itemLevel: number;
  rarity: "Normal" | "Magic" | "Rare";
  corrupted: boolean;
  mods: RolledCraftMod[];
  spentExalted: number;
  steps: string[];
};

export type CraftAction =
  | "transmutation"
  | "augmentation"
  | "regal"
  | "exalted"
  | "chaos"
  | "annulment"
  | "vaal"
  | "essence_life"
  | "essence_fire"
  | "essence_cold"
  | "essence_lightning"
  | "essence_phys"
  | "essence_speed"
  | "abyss_jawbone"
  | "abyss_rib"
  | "abyss_collarbone"
  | "abyss_ancient_jawbone"
  | "abyss_ancient_rib"
  | "abyss_ancient_collarbone"
  | "scour";

export type CraftOmen =
  | "none"
  | "whittling"
  | "dextral_exalt"
  | "sinistral_exalt"
  | "dextral_annul"
  | "sinistral_annul"
  | "dextral_necromancy"
  | "sinistral_necromancy"
  | "light";

export const CRAFT_ACTION_COST_EX: Record<CraftAction, number> = {
  transmutation: 0.05,
  augmentation: 0.05,
  regal: 0.25,
  exalted: 1,
  chaos: 2,
  annulment: 5,
  vaal: 0.5,
  essence_life: 2,
  essence_fire: 1.5,
  essence_cold: 1.5,
  essence_lightning: 1.5,
  essence_phys: 3,
  essence_speed: 4,
  abyss_jawbone: 3,
  abyss_rib: 3,
  abyss_collarbone: 4,
  abyss_ancient_jawbone: 25,
  abyss_ancient_rib: 25,
  abyss_ancient_collarbone: 30,
  scour: 0
};

export const POE2_CRAFT_MOD_POOL: CraftModDef[] = [
  {
    id: "max_life",
    affix: "prefix",
    labelPt: "Vida Máxima",
    labelEn: "Maximum Life",
    template: "+# to maximum Life",
    categories: ["armour", "jewellery", "boots"],
    tiers: [
      { tier: 1, minIlvl: 82, minVal: 110, maxVal: 130, weight: 600 },
      { tier: 2, minIlvl: 72, minVal: 90, maxVal: 109, weight: 900 },
      { tier: 3, minIlvl: 58, minVal: 70, maxVal: 89, weight: 1000 },
      { tier: 4, minIlvl: 35, minVal: 45, maxVal: 69, weight: 1000 },
      { tier: 5, minIlvl: 1, minVal: 20, maxVal: 44, weight: 1000 }
    ]
  },
  {
    id: "max_es",
    affix: "prefix",
    labelPt: "Escudo de Energia",
    labelEn: "Maximum Energy Shield",
    template: "+# to maximum Energy Shield",
    categories: ["armour", "jewellery", "boots"],
    tiers: [
      { tier: 1, minIlvl: 80, minVal: 60, maxVal: 78, weight: 600 },
      { tier: 2, minIlvl: 65, minVal: 42, maxVal: 59, weight: 900 },
      { tier: 3, minIlvl: 40, minVal: 24, maxVal: 41, weight: 1000 },
      { tier: 4, minIlvl: 1, minVal: 10, maxVal: 23, weight: 1000 }
    ]
  },
  {
    id: "move_speed",
    affix: "prefix",
    labelPt: "Velocidade de Movimento",
    labelEn: "Movement Speed",
    template: "#% increased Movement Speed",
    categories: ["boots"],
    tiers: [
      { tier: 1, minIlvl: 82, minVal: 35, maxVal: 35, weight: 400 },
      { tier: 2, minIlvl: 65, minVal: 30, maxVal: 30, weight: 800 },
      { tier: 3, minIlvl: 45, minVal: 25, maxVal: 25, weight: 1000 },
      { tier: 4, minIlvl: 25, minVal: 20, maxVal: 20, weight: 1000 },
      { tier: 5, minIlvl: 1, minVal: 10, maxVal: 15, weight: 1000 }
    ]
  },
  {
    id: "inc_phys",
    affix: "prefix",
    labelPt: "% Dano Físico",
    labelEn: "Increased Physical Damage",
    template: "#% increased Physical Damage",
    categories: ["weapon"],
    tiers: [
      { tier: 1, minIlvl: 82, minVal: 155, maxVal: 179, weight: 250 },
      { tier: 2, minIlvl: 72, minVal: 135, maxVal: 154, weight: 500 },
      { tier: 3, minIlvl: 60, minVal: 110, maxVal: 134, weight: 800 },
      { tier: 4, minIlvl: 35, minVal: 75, maxVal: 109, weight: 1000 },
      { tier: 5, minIlvl: 1, minVal: 40, maxVal: 74, weight: 1000 }
    ]
  },
  {
    id: "flat_phys",
    affix: "prefix",
    labelPt: "Dano Físico Adicional",
    labelEn: "Added Physical Damage",
    template: "Adds # Physical Damage",
    categories: ["weapon", "jewellery"],
    tiers: [
      { tier: 1, minIlvl: 80, minVal: 34, maxVal: 48, weight: 400 },
      { tier: 2, minIlvl: 65, minVal: 22, maxVal: 33, weight: 750 },
      { tier: 3, minIlvl: 40, minVal: 12, maxVal: 21, weight: 1000 },
      { tier: 4, minIlvl: 1, minVal: 5, maxVal: 11, weight: 1000 }
    ]
  },
  {
    id: "spell_dmg",
    affix: "prefix",
    labelPt: "Dano de Feitiço",
    labelEn: "Spell Damage",
    template: "#% increased Spell Damage",
    categories: ["weapon", "jewellery"],
    tiers: [
      { tier: 1, minIlvl: 80, minVal: 95, maxVal: 119, weight: 400 },
      { tier: 2, minIlvl: 65, minVal: 70, maxVal: 94, weight: 800 },
      { tier: 3, minIlvl: 35, minVal: 45, maxVal: 69, weight: 1000 },
      { tier: 4, minIlvl: 1, minVal: 20, maxVal: 44, weight: 1000 }
    ]
  },
  {
    id: "spirit",
    affix: "prefix",
    labelPt: "Espírito",
    labelEn: "Spirit",
    template: "+# to Spirit",
    categories: ["armour", "jewellery"],
    tiers: [
      { tier: 1, minIlvl: 78, minVal: 46, maxVal: 55, weight: 350 },
      { tier: 2, minIlvl: 55, minVal: 32, maxVal: 45, weight: 700 },
      { tier: 3, minIlvl: 1, minVal: 18, maxVal: 31, weight: 900 }
    ]
  },
  {
    id: "fire_res",
    affix: "suffix",
    labelPt: "Resistência a Fogo",
    labelEn: "Fire Resistance",
    template: "+#% to Fire Resistance",
    categories: ["armour", "jewellery", "boots"],
    tiers: [
      { tier: 1, minIlvl: 82, minVal: 41, maxVal: 45, weight: 700 },
      { tier: 2, minIlvl: 68, minVal: 36, maxVal: 40, weight: 900 },
      { tier: 3, minIlvl: 48, minVal: 26, maxVal: 35, weight: 1000 },
      { tier: 4, minIlvl: 1, minVal: 12, maxVal: 25, weight: 1000 }
    ]
  },
  {
    id: "cold_res",
    affix: "suffix",
    labelPt: "Resistência a Gelo",
    labelEn: "Cold Resistance",
    template: "+#% to Cold Resistance",
    categories: ["armour", "jewellery", "boots"],
    tiers: [
      { tier: 1, minIlvl: 82, minVal: 41, maxVal: 45, weight: 700 },
      { tier: 2, minIlvl: 68, minVal: 36, maxVal: 40, weight: 900 },
      { tier: 3, minIlvl: 48, minVal: 26, maxVal: 35, weight: 1000 },
      { tier: 4, minIlvl: 1, minVal: 12, maxVal: 25, weight: 1000 }
    ]
  },
  {
    id: "lightning_res",
    affix: "suffix",
    labelPt: "Resistência a Raio",
    labelEn: "Lightning Resistance",
    template: "+#% to Lightning Resistance",
    categories: ["armour", "jewellery", "boots"],
    tiers: [
      { tier: 1, minIlvl: 82, minVal: 41, maxVal: 45, weight: 700 },
      { tier: 2, minIlvl: 68, minVal: 36, maxVal: 40, weight: 900 },
      { tier: 3, minIlvl: 48, minVal: 26, maxVal: 35, weight: 1000 },
      { tier: 4, minIlvl: 1, minVal: 12, maxVal: 25, weight: 1000 }
    ]
  },
  {
    id: "chaos_res",
    affix: "suffix",
    labelPt: "Resistência a Caos",
    labelEn: "Chaos Resistance",
    template: "+#% to Chaos Resistance",
    categories: ["armour", "jewellery", "boots"],
    tiers: [
      { tier: 1, minIlvl: 80, minVal: 24, maxVal: 29, weight: 350 },
      { tier: 2, minIlvl: 60, minVal: 17, maxVal: 23, weight: 550 },
      { tier: 3, minIlvl: 30, minVal: 9, maxVal: 16, weight: 700 }
    ]
  },
  {
    id: "attack_cast_speed",
    affix: "suffix",
    labelPt: "Velocidade de Ataque/Conjuração",
    labelEn: "Attack / Cast Speed",
    template: "#% increased Attack/Cast Speed",
    categories: ["weapon", "jewellery"],
    tiers: [
      { tier: 1, minIlvl: 80, minVal: 23, maxVal: 27, weight: 500 },
      { tier: 2, minIlvl: 60, minVal: 17, maxVal: 22, weight: 800 },
      { tier: 3, minIlvl: 30, minVal: 10, maxVal: 16, weight: 1000 },
      { tier: 4, minIlvl: 1, minVal: 5, maxVal: 9, weight: 1000 }
    ]
  },
  {
    id: "crit_chance",
    affix: "suffix",
    labelPt: "Chance de Crítico",
    labelEn: "Critical Hit Chance",
    template: "#% increased Critical Hit Chance",
    categories: ["weapon", "jewellery"],
    tiers: [
      { tier: 1, minIlvl: 80, minVal: 32, maxVal: 38, weight: 500 },
      { tier: 2, minIlvl: 55, minVal: 22, maxVal: 31, weight: 800 },
      { tier: 3, minIlvl: 1, minVal: 12, maxVal: 21, weight: 1000 }
    ]
  },
  {
    id: "plus_skills",
    affix: "suffix",
    labelPt: "+Nível de Habilidades",
    labelEn: "+Level of All Skills",
    template: "+# to Level of all Skills",
    categories: ["weapon", "jewellery"],
    tiers: [
      { tier: 1, minIlvl: 82, minVal: 4, maxVal: 5, weight: 150 },
      { tier: 2, minIlvl: 65, minVal: 3, maxVal: 3, weight: 300 },
      { tier: 3, minIlvl: 35, minVal: 2, maxVal: 2, weight: 500 },
      { tier: 4, minIlvl: 1, minVal: 1, maxVal: 1, weight: 700 }
    ]
  },
  {
    id: "attributes",
    affix: "suffix",
    labelPt: "Atributos (For/Des/Int)",
    labelEn: "Attributes",
    template: "+# to Attributes",
    categories: ["all"],
    tiers: [
      { tier: 1, minIlvl: 80, minVal: 28, maxVal: 33, weight: 700 },
      { tier: 2, minIlvl: 55, minVal: 20, maxVal: 27, weight: 900 },
      { tier: 3, minIlvl: 1, minVal: 10, maxVal: 19, weight: 1000 }
    ]
  }
];

export function getModPoolForCategory(category: CraftItemState["category"], itemLevel: number) {
  return POE2_CRAFT_MOD_POOL.filter(
    (m) => m.categories.includes("all") || m.categories.includes(category)
  )
    .map((m) => ({
      ...m,
      availableTiers: m.tiers.filter((t) => t.minIlvl <= itemLevel)
    }))
    .filter((m) => m.availableTiers.length > 0);
}

function rollModFromDef(def: CraftModDef, itemLevel: number): RolledCraftMod | null {
  const tiers = def.tiers.filter((t) => t.minIlvl <= itemLevel);
  if (!tiers.length) return null;
  const totalW = tiers.reduce((acc, t) => acc + t.weight, 0);
  let r = Math.random() * totalW;
  let picked = tiers[tiers.length - 1];
  for (const t of tiers) {
    r -= t.weight;
    if (r <= 0) {
      picked = t;
      break;
    }
  }
  const value = Math.floor(picked.minVal + Math.random() * (picked.maxVal - picked.minVal + 1));
  return {
    modId: def.id,
    affix: def.affix,
    tier: picked.tier,
    value,
    text: def.template.replace("#", String(value)),
    labelPt: def.labelPt
  };
}

function rollRandomMod(item: CraftItemState, forcedAffix?: CraftAffix): RolledCraftMod | null {
  const existingIds = new Set(item.mods.map((m) => m.modId));
  const prefixCount = item.mods.filter((m) => m.affix === "prefix").length;
  const suffixCount = item.mods.filter((m) => m.affix === "suffix").length;
  const maxPerAffix = item.rarity === "Magic" ? 1 : 3;

  const candidates = getModPoolForCategory(item.category, item.itemLevel).filter((m) => {
    if (existingIds.has(m.id)) return false;
    if (forcedAffix && m.affix !== forcedAffix) return false;
    if (m.affix === "prefix" && prefixCount >= maxPerAffix) return false;
    if (m.affix === "suffix" && suffixCount >= maxPerAffix) return false;
    return true;
  });

  if (!candidates.length) return null;
  const weighted = candidates.map((c) => ({
    def: c,
    weight: c.availableTiers.reduce((acc, t) => acc + t.weight, 0)
  }));
  const totalW = weighted.reduce((acc, w) => acc + w.weight, 0);
  let r = Math.random() * totalW;
  let chosen = weighted[weighted.length - 1].def;
  for (const w of weighted) {
    r -= w.weight;
    if (r <= 0) {
      chosen = w.def;
      break;
    }
  }
  return rollModFromDef(chosen, item.itemLevel);
}

const ESSENCE_TO_MOD: Partial<Record<CraftAction, string>> = {
  essence_life: "max_life",
  essence_fire: "fire_res",
  essence_cold: "cold_res",
  essence_lightning: "lightning_res",
  essence_phys: "inc_phys",
  essence_speed: "attack_cast_speed"
};

export function applyCraftStep(
  state: CraftItemState,
  action: CraftAction,
  omen: CraftOmen = "none"
): { next: CraftItemState; message: string } {
  if (action === "scour") {
    return {
      next: {
        ...state,
        rarity: "Normal",
        corrupted: false,
        mods: [],
        spentExalted: 0,
        steps: ["Resetado para item Normal"]
      },
      message: "Item resetado para Normal."
    };
  }

  if (state.corrupted) {
    return { next: state, message: "Item corrompido não pode ser modificado." };
  }

  const next: CraftItemState = {
    ...state,
    mods: [...state.mods],
    steps: [...state.steps],
    spentExalted: Number((state.spentExalted + CRAFT_ACTION_COST_EX[action]).toFixed(2))
  };

  if (action === "transmutation") {
    if (state.rarity !== "Normal") return { next: state, message: "Transmutation exige item Normal." };
    next.rarity = "Magic";
    const mod = rollRandomMod(next);
    if (mod) next.mods.push(mod);
    next.steps.push(`Transmutation -> ${mod?.text ?? "Magic"}`);
    return { next, message: `Transformado em Magic (${mod?.text ?? ""}).` };
  }

  if (action === "augmentation") {
    if (state.rarity !== "Magic" || state.mods.length >= 2) {
      return { next: state, message: "Augmentation exige item Magic com 1 mod." };
    }
    const mod = rollRandomMod(next);
    if (!mod) return { next: state, message: "Sem espaço para novo mod." };
    next.mods.push(mod);
    next.steps.push(`Augmentation -> ${mod.text}`);
    return { next, message: `Adicionado: ${mod.text}.` };
  }

  if (action === "regal") {
    if (state.rarity !== "Magic") return { next: state, message: "Regal exige item Magic." };
    next.rarity = "Rare";
    const mod = rollRandomMod(next);
    if (mod) next.mods.push(mod);
    next.steps.push(`Regal -> Rare + ${mod?.text ?? ""}`);
    return { next, message: `Promovido para Rare (+ ${mod?.text ?? ""}).` };
  }

  if (action === "exalted") {
    if (state.rarity !== "Rare" || state.mods.length >= 6) {
      return { next: state, message: "Exalted exige item Rare com menos de 6 mods." };
    }
    const forced = omen === "dextral_exalt" ? "suffix" : omen === "sinistral_exalt" ? "prefix" : undefined;
    const mod = rollRandomMod(next, forced);
    if (!mod) return { next: state, message: "Sem espaço disponível para esse afixo." };
    next.mods.push(mod);
    next.steps.push(`Exalted${forced ? ` (${omen})` : ""} -> + ${mod.text}`);
    return { next, message: `Exalted adicionou: ${mod.text}.` };
  }

  if (action === "chaos") {
    if (state.rarity !== "Rare" || state.mods.length === 0) {
      return { next: state, message: "Chaos no PoE2 exige item Rare com pelo menos 1 mod." };
    }
    let removeIdx = Math.floor(Math.random() * next.mods.length);
    if (omen === "whittling") {
      // Omen of Whittling removes the lowest-level (highest tier number) modifier
      let worstTier = -1;
      next.mods.forEach((m, idx) => {
        if (m.tier > worstTier) {
          worstTier = m.tier;
          removeIdx = idx;
        }
      });
    }
    const [removed] = next.mods.splice(removeIdx, 1);
    const added = rollRandomMod(next);
    if (added) next.mods.push(added);
    next.steps.push(`Chaos${omen === "whittling" ? " (Whittling)" : ""}: -${removed.text} / +${added?.text ?? ""}`);
    return { next, message: `Chaos removeu "${removed.text}" e adicionou "${added?.text ?? ""}".` };
  }

  if (action === "annulment") {
    if (next.mods.length === 0) return { next: state, message: "O item não tem mods para remover." };
    let candidateIndices = next.mods.map((_, i) => i);
    if (omen === "light") {
      const desecrated = candidateIndices.filter((i) => next.mods[i].origin === "desecrated");
      if (desecrated.length === 0) {
        return { next: state, message: "Omen of Light exige pelo menos 1 mod Desecrated (Abyss) no item." };
      }
      candidateIndices = desecrated;
    } else if (omen === "dextral_annul") {
      const sufs = candidateIndices.filter((i) => next.mods[i].affix === "suffix");
      if (sufs.length === 0) return { next: state, message: "Nenhum sufixo disponível para Dextral Annulment." };
      candidateIndices = sufs;
    } else if (omen === "sinistral_annul") {
      const pres = candidateIndices.filter((i) => next.mods[i].affix === "prefix");
      if (pres.length === 0) return { next: state, message: "Nenhum prefixo disponível para Sinistral Annulment." };
      candidateIndices = pres;
    }
    const idx = candidateIndices[Math.floor(Math.random() * candidateIndices.length)];
    const [removed] = next.mods.splice(idx, 1);
    next.steps.push(`Annulment${omen !== "none" ? ` (${omen})` : ""}: -${removed.text}`);
    return { next, message: `Annulment removeu: ${removed.text}.` };
  }

  if (action === "vaal") {
    next.corrupted = true;
    const roll = Math.random();
    if (roll < 0.35) {
      next.steps.push("Vaal Orb: Corrompido (nada mudou)");
      return { next, message: "Vaal Orb corrompeu o item sem alterar mods." };
    }
    if (roll < 0.7 && next.mods.length > 0) {
      const idx = Math.floor(Math.random() * next.mods.length);
      const [removed] = next.mods.splice(idx, 1);
      const added = rollRandomMod(next);
      if (added) next.mods.push(added);
      next.steps.push(`Vaal Orb: -${removed.text} / +${added?.text ?? ""}`);
      return { next, message: `Vaal Orb trocou "${removed.text}" por "${added?.text ?? ""}".` };
    }
    next.steps.push("Vaal Orb: Corrompido (+1 Enchantment / Socket)");
    return { next, message: "Vaal Orb corrompeu com bônus especial (Socket/Enchant)!" };
  }

  const essenceModId = ESSENCE_TO_MOD[action];
  if (essenceModId) {
    if (state.rarity !== "Normal" && state.rarity !== "Magic") {
      return { next: state, message: "Essence no PoE2 aplica em item Normal ou Magic." };
    }
    const def = POE2_CRAFT_MOD_POOL.find((m) => m.id === essenceModId);
    if (!def) return { next: state, message: "Essence não encontrada." };
    next.rarity = state.rarity === "Normal" ? "Magic" : "Rare";
    if (!next.mods.some((m) => m.modId === def.id)) {
      const guaranteed = rollModFromDef(def, next.itemLevel);
      if (guaranteed) next.mods.push({ ...guaranteed, origin: "essence" });
      next.steps.push(`Essence (${def.labelPt}) -> + ${guaranteed?.text ?? ""}`);
      return { next, message: `Essence garantiu: ${guaranteed?.text ?? def.labelPt}.` };
    }
    return { next: state, message: "O item já possui esse mod." };
  }

  if (action.startsWith("abyss_")) {
    if (state.rarity !== "Rare") {
      return { next: state, message: "Ossos do Abismo (Desecrate) exigem item Rare." };
    }
    const isAncient = action.includes("_ancient_");
    if (action.includes("jawbone") && state.category !== "weapon") {
      return { next: state, message: "Jawbone aplica apenas em Armas." };
    }
    if (action.includes("rib") && state.category !== "armour" && state.category !== "boots") {
      return { next: state, message: "Rib aplica apenas em Armaduras / Elmos / Luvas / Botas." };
    }
    if (action.includes("collarbone") && state.category !== "jewellery") {
      return { next: state, message: "Collarbone aplica apenas em Anéis / Amuletos / Cintos." };
    }
    if (next.mods.length >= 6) {
      return { next: state, message: "Item já possui 6/6 mods. Libere um espaço antes de usar Desecrate." };
    }

    const forced =
      omen === "dextral_necromancy" ? "suffix" : omen === "sinistral_necromancy" ? "prefix" : undefined;
    let rolled = rollRandomMod(next, forced);
    if (rolled && isAncient && rolled.tier > 2) {
      // Ancient Bones bias strongly toward T1-T2 high-tier rolls
      const def = POE2_CRAFT_MOD_POOL.find((m) => m.id === rolled!.modId);
      if (def) {
        const highTiers = def.tiers.filter((t) => t.minIlvl <= next.itemLevel && t.tier <= 2);
        if (highTiers.length > 0) {
          const picked = highTiers[Math.floor(Math.random() * highTiers.length)];
          const val =
            picked.minVal + Math.floor(Math.random() * Math.max(1, picked.maxVal - picked.minVal + 1));
          rolled = {
            ...rolled,
            tier: picked.tier,
            value: val,
            text: def.template.replace("#", String(val))
          };
        }
      }
    }
    if (!rolled) {
      return { next: state, message: "Sem espaço disponível para esse afixo Desecrated." };
    }
    const desecrated: RolledCraftMod = { ...rolled, origin: "desecrated" };
    next.mods.push(desecrated);
    const label = isAncient ? "Ancient Abyss" : "Preserved Abyss";
    next.steps.push(`${label}${forced ? ` (${omen})` : ""} -> + [Abyss] ${desecrated.text}`);
    return { next, message: `${label} adicionou mod Desecrated: ${desecrated.text}.` };
  }

  return { next: state, message: "Ação desconhecida." };
}

export function calculateCraftOdds(input: {
  category: CraftItemState["category"];
  itemLevel: number;
  targetModId: string;
  minTier?: number;
  currency?: "exalted" | "chaos";
}) {
  const pool = getModPoolForCategory(input.category, input.itemLevel);
  const target = pool.find((m) => m.id === input.targetModId);
  if (!target) {
    return {
      found: false,
      probabilityPerTry: 0,
      avgAttempts: null as number | null,
      estimatedCostExalted: null as number | null,
      note: "Modificador não disponível para esta categoria/iLvl."
    };
  }

  const sameAffix = pool.filter((m) => m.affix === target.affix);
  const totalWeight = sameAffix.reduce(
    (sum, m) => sum + m.availableTiers.reduce((s, t) => s + t.weight, 0),
    0
  );
  const matchingWeight = target.availableTiers
    .filter((t) => (input.minTier ? t.tier <= input.minTier : true))
    .reduce((s, t) => s + t.weight, 0);

  const prob = totalWeight > 0 ? matchingWeight / totalWeight : 0;
  const avgAttempts = prob > 0 ? Math.ceil(1 / prob) : null;
  const costPerTry = input.currency === "chaos" ? CRAFT_ACTION_COST_EX.chaos : CRAFT_ACTION_COST_EX.exalted;

  return {
    found: true,
    modLabel: target.labelPt,
    affix: target.affix,
    probabilityPerTry: Number((prob * 100).toFixed(2)),
    avgAttempts,
    estimatedCostExalted: avgAttempts ? Number((avgAttempts * costPerTry).toFixed(1)) : null,
    note: `Baseado no pool de ${sameAffix.length} ${target.affix === "prefix" ? "prefixos" : "sufixos"} em iLvl ${input.itemLevel}.`
  };
}
