// Build a compact, ambiguity-aware affix index from the pinned PoB2 export.
const fs = require('node:fs');
const path = require('node:path');
const { buildModSignature } = require('../shared/build-mod-text.ts');
const base = 'https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/v0.23.1/src/Data/';
async function read(file) {
  const r = await fetch(base + file, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw Error(file + ': ' + r.status);
  return r.text();
}
function parse(source) {
  return [...source.matchAll(/^\s*\["(?:\\.|[^"\\])*"\]\s*=\s*\{(.*?)\bstatOrder\s*=/gm)]
    .flatMap(([, fields]) => {
      const normalAffix = /\baffix\s*=\s*"[^"]+"/.test(fields);
      const kind = fields.match(/\btype\s*=\s*"(Prefix|Suffix)"/)?.[1]?.toLowerCase();
      const stats = fields.match(/\baffix\s*=\s*"(?:\\.|[^"\\])*"\s*,\s*(.*)/)?.[1];
      if (!stats) return [];
      return [...stats.matchAll(/"(?:\\.|[^"\\])*"/g)].flatMap(([quoted]) => {
        try { return JSON.parse(quoted).split(/\r?\n/).map(buildModSignature).filter(Boolean).map(text => ({ text, kind, normalAffix })); }
        catch { return []; }
      });
    });
}
async function main() {
  const [normal, special] = await Promise.all(['ModItem.lua', 'ModItemExclusive.lua'].map(read));
  const index = new Map();
  const exclusive = new Set(parse(special).map(e => e.text));
  for (const { text, kind, normalAffix } of parse(normal)) {
    if (!normalAffix) { exclusive.add(text); continue; }
    const kinds = index.get(text) || new Set();
    kinds.add(kind || 'other'); index.set(text, kinds);
  }
  const result = { prefix: [], suffix: [], legacyAmbiguous: [] };
  for (const [text, kinds] of index) {
    if (kinds.size !== 1) continue;
    const k = kinds.values().next().value;
    if (k !== 'prefix' && k !== 'suffix') continue;
    result[k].push(text);
    if (exclusive.has(text)) result.legacyAmbiguous.push(text);
  }
  if (result.prefix.length < 100 || result.suffix.length < 100) throw Error('Incomplete PoB affix catalog');
  for (const list of Object.values(result)) list.sort();
  fs.writeFileSync(path.resolve(__dirname, '../vendor/pob2-skills/item-affixes.json'), JSON.stringify(result) + '\n');
  console.log(Object.fromEntries(Object.entries(result).map(([key,val]) => [key,val.length])));
}
main().catch(e => { console.error(e); process.exitCode = 1; });
