import zlib from "node:zlib";
import { parsePobBuildViews } from "./pob2-build-views";
import { parseDotBuildText, type ImportedDotBuild, type PobTargetModKind, type TargetSlotSpec } from "../shared/dotbuild";
import type { CompanionSlot } from "../shared/types";
import { readBuildMod, stripPobModRanges } from "../shared/build-mod-text";

function mapPobSlot(raw: string): CompanionSlot | null {
  const s = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (s === "weapon1" || s === "weapon") return "Weapon";
  if (s === "weapon2" || s === "offhand") return "Offhand";
  if (s === "weapon1swap") return "Weapon2";
  if (s === "weapon2swap" || s === "offhand2") return "Offhand2";
  if (s === "helmet" || s === "helm") return "Helm";
  if (s === "bodyarmour" || s === "body") return "BodyArmour";
  if (s === "gloves") return "Gloves";
  if (s === "boots") return "Boots";
  if (s === "amulet") return "Amulet";
  if (s === "ring1" || s === "ring") return "Ring";
  if (s === "ring2") return "Ring2";
  if (s === "belt") return "Belt";
  if (s === "flask1" || s === "flask") return "Flask";
  if (s === "flask2") return "Flask2";
  if (s === "charm1" || s === "charm") return "Charm";
  if (s === "charm2") return "Charm2";
  if (s === "charm3") return "Charm3";
  return null;
}

function parsePobItemBlock(rawBlock: string): Omit<TargetSlotSpec, "slot"> {
  const lines = stripPobModRanges(rawBlock).split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  let name = "Item";
  let base: string | undefined;
  const keyStats: string[] = [];
  const modKinds: Array<PobTargetModKind | null> = [];
  let headerLines = 0;
  let implicitLeft: number | undefined;
  let unique = false;

  for (const line of lines) {
    const boundary = line.match(/^Implicits:\s*(\d+)$/i);
    if (boundary) {
      implicitLeft = Number(boundary[1]);
      continue;
    }
    if (/^Rarity:\s*UNIQUE$/i.test(line)) unique = true;
    if (/^(Rarity|Unique ID|Item Level|Quality|Sockets|LevelReq|Implicits|Variant|Selected Variant|Has Alt Variant|Armour|Evasion|Energy Shield|Radius|Limited to|League|Crafted|Prefix|Suffix|EnergyShieldBasePercentile|ArmourBasePercentile|EvasionBasePercentile|Charm Slots|Spirit|Ward|Unreleased|Rune|Catalyst|CatalystQuality|Talisman Tier):/i.test(line)) continue;
    if (/^(Corrupted|Twice Corrupted|Mirrored|Sanctified|Unidentified|Split)$/i.test(line) ||
        /^Requires Class\b/i.test(line) ||
        /^<[^>]+>$/.test(line)) continue;
    const annotation = line.match(/^(?:\{[^}]+\}\s*)+/)?.[0];
    const parsedMod = readBuildMod(line);
    const text = readBuildMod(annotation ? line.slice(annotation.length) : line).text;
    if (!text) continue;

    if (implicitLeft === undefined && !annotation) {
      if (headerLines === 0) {
        name = text;
        headerLines++;
        continue;
      }
      if (headerLines === 1 && !/[+\d%]/.test(text)) {
        base = text;
        headerLines++;
        continue;
      }
      if (!/[+\d%]/.test(text) && !/^(Adds|Grants|Allocates|Skills|Your|Cannot|Trigger)/i.test(text)) continue;
    }

    const kind: PobTargetModKind | null = parsedMod.kind ?? (implicitLeft !== undefined && implicitLeft > 0 ? "implicit"
      : unique ? "other"
      : implicitLeft !== undefined ? "explicit" : null);
    if (implicitLeft !== undefined && implicitLeft > 0) implicitLeft--;
    keyStats.push(text);
    modKinds.push(kind);
    if (keyStats.length >= 8) break;
  }

  return { name, base, keyStats, ...(modKinds.some(Boolean) ? { modKinds } : {}) };
}

function equipmentAttribute(source: string, name: "id" | "name" | "itemId" | "activeItemSet") {
  for (const entry of source.matchAll(/([A-Za-z]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    if (entry[1].toLowerCase() === name.toLowerCase()) return entry[2] ?? entry[3];
  }
  return undefined;
}

export function parsePob2Xml(xml: string, fallbackName = "Build importada"): ImportedDotBuild {
  const classMatch = xml.match(/className="([^"]+)"/i);
  const ascMatch = xml.match(/ascendClassName="([^"]+)"/i);
  const levelMatch = xml.match(/<Build[^>]*\blevel="(\d+)"/i);
  const mainSkillMatch = xml.match(/<Skill[^>]*\bmainActiveSkill="[^"]*"[^>]*>[\s\S]*?<Gem[^>]*nameSpec="([^"]+)"/i)
    ?? xml.match(/<Gem[^>]*nameSpec="([^"]+)"/i);

  const equipment = xml.match(/<Items\b([^>]*)>([\s\S]*?)<\/Items>/i);
  const source = equipment?.[2] ?? xml;
  const itemsById = new Map<string, Omit<TargetSlotSpec, "slot">>();
  const itemRegex = /<Item\b[^>]*\bid="(\d+)"[^>]*>([\s\S]*?)<\/Item>/gi;
  let m: RegExpExecArray | null;
  while ((m = itemRegex.exec(source)) !== null) {
    itemsById.set(m[1], parsePobItemBlock(m[2]));
  }

  const targetSlots: Partial<Record<CompanionSlot, TargetSlotSpec>> = {};
  const sets = [...source.matchAll(/<ItemSet\b([^>]*)>([\s\S]*?)<\/ItemSet>/gi)];
  const activeId = equipmentAttribute(equipment?.[1] ?? "", "activeItemSet");
  const selected = sets.find(match => equipmentAttribute(match[1], "id") === activeId) ?? sets[0];
  for (const match of (selected?.[2] ?? source).matchAll(/<Slot\b([^>]*)>/gi)) {
    const slot = mapPobSlot(equipmentAttribute(match[1], "name") ?? "");
    const item = itemsById.get(equipmentAttribute(match[1], "itemId") ?? "");
    if (!slot || !item || targetSlots[slot]) continue;
    targetSlots[slot] = { slot, ...item };
  }

  const skills: string[] = [];
  const gemRegex = /<Gem\b[^>]*\bnameSpec="([^"]+)"/gi;
  while ((m = gemRegex.exec(xml)) !== null) {
    if (!skills.includes(m[1])) skills.push(m[1]);
    if (skills.length >= 12) break;
  }

  const className = classMatch?.[1] && classMatch[1] !== "None" ? classMatch[1] : null;
  const ascendancy = ascMatch?.[1] && ascMatch[1] !== "None" ? ascMatch[1] : null;
  const mainSkill = mainSkillMatch?.[1] ?? skills[0] ?? null;
  const derivedName =
    [ascendancy || className, mainSkill].filter(Boolean).join(" · ") || fallbackName;

  return {
    ...parsePobBuildViews(xml),
    name: derivedName,
    className,
    ascendancy,
    level: levelMatch ? Number.parseInt(levelMatch[1], 10) : null,
    mainSkill,
    skills,
    targetSlots,
    notes: [],
    importedAt: new Date().toISOString()
  };
}

export function decodePob2ShareCode(code: string): string {
  const clean = code.trim().replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  const buf = Buffer.from(clean, "base64");
  return zlib.inflateSync(buf).toString("utf8");
}

export async function importPob2Source(rawInput: string): Promise<ImportedDotBuild> {
  let text = rawInput.trim();
  if (!text) {
    throw new Error("Cole um código de compartilhamento, link pobb.in ou XML.");
  }

  // Support pobb.in links automatically
  const pobbinMatch = text.match(/^https?:\/\/(?:www\.)?pobb\.in\/([A-Za-z0-9_-]+)/i);
  if (pobbinMatch) {
    const res = await fetch(`https://pobb.in/${pobbinMatch[1]}/raw`, {
      headers: { "User-Agent": "LuminarchCompanion/PoB2" },
      signal: AbortSignal.timeout(10_000)
    });
    if (!res.ok) {
      throw new Error(`Não foi possível baixar o PoB de pobb.in (HTTP ${res.status}).`);
    }
    text = (await res.text()).trim();
  }

  if (text.startsWith("<") && text.includes("<PathOfBuilding")) {
    return parsePob2Xml(text);
  }

  if (text.startsWith("{")) {
    return parseDotBuildText(text, "Build importada");
  }

  // Try decoding as Base64url + zlib PoB2 share code
  try {
    const xml = decodePob2ShareCode(text);
    if (xml.includes("<PathOfBuilding")) {
      return parsePob2Xml(xml);
    }
  } catch {
    // Fall through to generic .build parser
  }

  return parseDotBuildText(text, "Build Importada");
}
