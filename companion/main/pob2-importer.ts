import zlib from "node:zlib";
import { parseDotBuildText, type ImportedDotBuild, type TargetSlotSpec } from "../shared/dotbuild";
import type { CompanionSlot } from "../shared/types";

function mapPobSlot(raw: string): CompanionSlot | null {
  const s = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (s === "weapon1" || s === "weapon") return "Weapon";
  if (s === "weapon2" || s === "weapon1swap") return "Offhand";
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

function parsePobItemBlock(rawBlock: string): { name: string; base?: string; mods: string[] } {
  const lines = rawBlock
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let name = "Item";
  let base: string | undefined;
  const mods: string[] = [];
  let headerLines = 0;

  for (const line of lines) {
    if (/^(Rarity|Unique ID|Item Level|Quality|Sockets|LevelReq|Implicits|Variant|Selected Variant|Has Alt Variant|Armour|Evasion|Energy Shield|Radius|Limited to|League|Crafted|Prefix|Suffix|EnergyShieldBasePercentile|ArmourBasePercentile|EvasionBasePercentile):/i.test(line)) {
      continue;
    }
    if (line.startsWith("{") && line.includes("}")) {
      const cleaned = line.replace(/^\{[^}]+\}/g, "").trim();
      if (cleaned) mods.push(cleaned);
      continue;
    }
    if (headerLines === 0) {
      name = line;
      headerLines += 1;
      continue;
    }
    if (headerLines === 1 && !/[+\d%]/.test(line)) {
      base = line;
      headerLines += 1;
      continue;
    }
    if (/[+\d%]/.test(line) || /^(Adds|Grants|Allocates|Skills|Your|Cannot|Trigger)/i.test(line)) {
      mods.push(line);
    }
  }

  return { name, base, mods: mods.slice(0, 8) };
}

export function parsePob2Xml(xml: string, fallbackName = "PoB2 Build"): ImportedDotBuild {
  const classMatch = xml.match(/className="([^"]+)"/i);
  const ascMatch = xml.match(/ascendClassName="([^"]+)"/i);
  const levelMatch = xml.match(/<Build[^>]*\blevel="(\d+)"/i);
  const mainSkillMatch = xml.match(/<Skill[^>]*\bmainActiveSkill="[^"]*"[^>]*>[\s\S]*?<Gem[^>]*nameSpec="([^"]+)"/i)
    ?? xml.match(/<Gem[^>]*nameSpec="([^"]+)"/i);

  const itemsById = new Map<string, { name: string; base?: string; mods: string[] }>();
  const itemRegex = /<Item\b[^>]*\bid="(\d+)"[^>]*>([\s\S]*?)<\/Item>/gi;
  let m: RegExpExecArray | null;
  while ((m = itemRegex.exec(xml)) !== null) {
    itemsById.set(m[1], parsePobItemBlock(m[2]));
  }

  const targetSlots: Partial<Record<CompanionSlot, TargetSlotSpec>> = {};
  const slotRegex = /<Slot\b[^>]*\bname="([^"]+)"[^>]*\bitemId="(\d+)"[^>]*\/?>/gi;
  while ((m = slotRegex.exec(xml)) !== null) {
    const slot = mapPobSlot(m[1]);
    const item = itemsById.get(m[2]);
    if (!slot || !item || targetSlots[slot]) continue;
    targetSlots[slot] = {
      slot,
      name: item.name,
      base: item.base,
      keyStats: item.mods
    };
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
    throw new Error("Cole um código do PoB2, link pobb.in ou XML.");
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
    return parseDotBuildText(text, "Build PoB2");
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
