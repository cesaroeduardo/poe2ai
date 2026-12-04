import type { ItemMod, ModPart, ParsedItem } from "@/data/guide-catalog/parser/item-parser";
import type { CompanionSlot, GggItem, GggProperty, ItemModDetail } from "@/lib/catalog/types";

const FRAME_TYPE_BY_RARITY: Record<string, number> = {
  Normal: 0,
  Magic: 1,
  Rare: 2,
  Unique: 3,
  Gem: 4,
  Currency: 5
};

export function renderModPartLine(parts: ModPart[]): string {
  return parts.map((part) => part.text ?? part.shown ?? (part.value !== undefined ? String(part.value) : "")).join("").trim();
}

export function renderModText(mod: ItemMod): string {
  return mod.lines
    .map(renderModPartLine)
    .filter(Boolean)
    .join(" / ");
}

function countRuneSockets(sockets: string | undefined): { socketType: string }[] {
  if (!sockets) return [];
  const matches = sockets.match(/S/g);
  const count = matches ? matches.length : 0;
  return Array.from({ length: count }, () => ({ socketType: "rune" }));
}

export function parsedItemToGgg(
  parsed: ParsedItem,
  options?: { id?: string; slot?: CompanionSlot }
): { gggItem: GggItem; modDetails: ItemModDetail[] } {
  const isNamedRarity = parsed.rarity === "Rare" || parsed.rarity === "Unique";
  const name = isNamedRarity ? parsed.name : "";
  const typeLine = isNamedRarity ? parsed.base || parsed.name : parsed.name;
  const baseType = parsed.base || parsed.name;

  const requirements: GggProperty[] = [];
  if (typeof parsed.levelReq === "number") {
    requirements.push({ name: "Level", values: [[String(parsed.levelReq), 0]] });
  }
  for (const attr of parsed.attrs) {
    requirements.push({ name: attr.label, values: [[attr.value, 0]] });
  }

  const properties: GggProperty[] = [];
  if (typeof parsed.quality === "number") {
    properties.push({ name: "Quality", values: [[`+${parsed.quality}%`, 1]] });
  }
  for (const prop of parsed.properties) {
    properties.push({ name: prop.label, values: [[prop.value, 0]] });
  }

  const implicitMods: string[] = [];
  const explicitMods: string[] = [];
  const runeMods: string[] = [];
  const enchantMods: string[] = [];
  const modDetails: ItemModDetail[] = [];

  for (const mod of parsed.mods) {
    const lineTexts = mod.lines.map(renderModPartLine).filter(Boolean);
    const joined = lineTexts.join("\n");
    if (!joined) continue;

    if (mod.kind === "implicit") {
      implicitMods.push(...lineTexts);
    } else if (mod.kind === "rune") {
      runeMods.push(...lineTexts);
    } else if (mod.kind === "enchant") {
      enchantMods.push(...lineTexts);
    } else {
      explicitMods.push(...lineTexts);
    }

    const detail: ItemModDetail = {
      kind: mod.kind,
      text: renderModText(mod)
    };
    if (mod.origin) detail.origin = mod.origin;
    if (mod.name) detail.name = mod.name;
    if (typeof mod.tier === "number") detail.tier = mod.tier;
    if (mod.tags) detail.tags = mod.tags;
    if (typeof mod.roll === "number" && Number.isFinite(mod.roll)) {
      detail.roll = Math.round(mod.roll * 100) / 100;
    }
    modDetails.push(detail);
  }

  const gggItem: GggItem = {
    ...(options?.id ? { id: options.id } : {}),
    name,
    typeLine,
    baseType,
    identified: !parsed.unidentified,
    ...(typeof parsed.itemLevel === "number" ? { itemLevel: parsed.itemLevel } : {}),
    frameType: FRAME_TYPE_BY_RARITY[parsed.rarity] ?? 0,
    realm: "poe2",
    ...(options?.slot ? { inventoryId: options.slot } : {}),
    requirements,
    properties,
    implicitMods,
    explicitMods,
    runeMods,
    enchantMods,
    corrupted: Boolean(parsed.corrupted),
    ...(parsed.mirrored ? { mirrored: true } : {}),
    gemSockets: countRuneSockets(parsed.sockets)
  };

  return { gggItem, modDetails };
}
