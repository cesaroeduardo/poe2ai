import iconCatalog from "./item-icons.json";

const catalog = iconCatalog as {
  uniques: Record<string, string>;
  bases: Record<string, string>;
};

const PREFIX_STRIP = /^(superior|exceptional|expert|advanced|runeforged|runemastered|synthesised|corrupted)\s+/i;

function lookupBase(raw: string): string | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;
  if (catalog.bases[clean]) return catalog.bases[clean];

  const stripped = clean.replace(PREFIX_STRIP, "").trim();
  if (stripped && catalog.bases[stripped]) return catalog.bases[stripped];

  // Try matching the longest base name contained in the string (handles Magic item prefixes/suffixes like "Ample Ultimate Life Flask of ...")
  let bestKey = "";
  for (const key of Object.keys(catalog.bases)) {
    if (key.length > bestKey.length && clean.includes(key)) {
      bestKey = key;
    }
  }
  return bestKey ? catalog.bases[bestKey] : null;
}

export function resolveItemIconUrl(input: {
  name?: string | null;
  base?: string | null;
  rarity?: string | null;
}): string | null {
  const nameKey = (input.name ?? "").trim().toLowerCase();
  const baseKey = (input.base ?? "").trim().toLowerCase();

  if (nameKey && catalog.uniques[nameKey]) {
    return catalog.uniques[nameKey];
  }
  if (baseKey && catalog.uniques[baseKey]) {
    return catalog.uniques[baseKey];
  }
  if (baseKey) {
    const found = lookupBase(baseKey);
    if (found) return found;
  }
  if (nameKey) {
    const found = lookupBase(nameKey);
    if (found) return found;
  }
  return null;
}
