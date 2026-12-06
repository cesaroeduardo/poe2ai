// Generate the companion's compact gem gallery from Path of Building Community's
// pinned export. Original skill names, metadata and images © Grinding Gear Games.
const fs = require('node:fs');
const path = require('node:path');
const { zstdDecompressSync, deflateSync, crc32 } = require('node:zlib');
const TAG = 'v0.23.1';
const ROOT = 'https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/' + TAG + '/';
const columns = 24, tile = 64;
const out = path.join(__dirname, '..', 'vendor', 'pob2-skills');
const get = async file => {
  const r = await fetch(ROOT + file, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(file + ': HTTP ' + r.status);
  return r;
};
const text = async file => (await get(file)).text();
const field = (block, name) => {
  const m = block.match(new RegExp('^\\t' + name + ' = ("(?:\\\\.|[^"\\\\])*"|\\d+),?', 'm'));
  if (!m) return undefined;
  try { return JSON.parse(m[1]); } catch { return undefined; }
};
const bytesBE = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
function chunk(name, contents) {
  const body = Buffer.concat([Buffer.from(name), contents]);
  return Buffer.concat([bytesBE(contents.length), body, bytesBE(crc32(body))]);
}
function image({ width, height, rgba }) {
  const rows = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) rgba.copy(rows, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([bytesBE(width), bytesBE(height), Buffer.from([8, 6, 0, 0, 0])])),
    chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const rgb565 = n => [Math.round((n >> 11) * 255 / 31), Math.round(((n >> 5) & 63) * 255 / 63), Math.round((n & 31) * 255 / 31), 255];
function writeBC1(dds, sourceOffset, rgba, atlasWidth, tx, ty) {
  for (let y = 0; y < tile; y += 4) for (let x = 0; x < tile; x += 4) {
    const c0 = dds.readUInt16LE(sourceOffset), c1 = dds.readUInt16LE(sourceOffset + 2);
    const a = rgb565(c0), b = rgb565(c1);
    const palette = c0 > c1
      ? [a, b, a.map((v, i) => Math.round((v * 2 + b[i]) / 3)), a.map((v, i) => Math.round((v + b[i] * 2) / 3))]
      : [a, b, a.map((v, i) => Math.round((v + b[i]) / 2)), [0, 0, 0, 0]];
    const bits = dds.readUInt32LE(sourceOffset + 4);
    for (let k = 0; k < 16; k++) {
      const dst = ((ty + y + (k >> 2)) * atlasWidth + tx + x + (k & 3)) * 4;
      rgba.set(palette[(bits >>> (2 * k)) & 3], dst);
    }
    sourceOffset += 8;
  }
}
// Same requirement calculation as CalcTools.lua / GemTooltip.lua in the pinned PoB2 release.
function gemStatRequirement(level, weight, support) {
  if (weight === undefined) return undefined;
  if (weight === 0 || support) return 0;
  const req = Math.round((5 + (level - 3) * 1.7) * (weight / 100) ** .9) + 4;
  return req < 8 ? 0 : req;
}
async function main() {
  const files = ['act_str', 'act_int', 'act_dex', 'sup_int', 'sup_dex', 'sup_str', 'other', 'minion', 'spectre'];
  const [gems, assets, license, compressed, supportCompressed, ...defs] = await Promise.all([
    text('src/Data/Gems.lua'), text('src/Data/Skills/SkillAssets.lua'), text('LICENSE.md'),
    get('src/Data/Skills/gem-icons_64_64_BC1.dds.zst').then(r => r.arrayBuffer()),
    get('src/Data/Skills/gem-icons_108_108_RGBA.dds.zst').then(r => r.arrayBuffer()),
    ...files.map(file => text('src/Data/Skills/' + file + '.lua'))
  ]);
  const dds = zstdDecompressSync(Buffer.from(compressed));
  const mips = dds.readUInt32LE(28), count = dds.readUInt32LE(140), width = columns * tile;
  if (dds.toString('ascii', 0, 4) !== 'DDS ' || dds.readUInt32LE(128) !== 71 ||
      dds.readUInt32LE(12) !== tile || dds.readUInt32LE(16) !== tile || count < 100 || count > 1000) throw Error('Unexpected atlas format');
  let stride = 0;
  for (let i = 0; i < mips; i++) stride += Math.ceil(Math.max(1, tile >> i) / 4) ** 2 * 8;
  if (148 + count * stride !== dds.length) throw Error('Unexpected DDS array size');
  const assets64 = assets.match(/\["gem-icons_64_64_BC1\.dds\.zst"\]=\{([\s\S]*?)\n\t\t\}/)?.[1] ?? '';
  const iconId = new Map([...assets64.matchAll(/\["([^"]+)"\]=(\d+)/g)].map(m => [m[1].toLowerCase(), Number(m[2]) - 1]));
  const iconPaths = new Map(), levelTables = new Map();
  const supportDds = zstdDecompressSync(Buffer.from(supportCompressed));
  const supportSize = 108, supportMips = supportDds.readUInt32LE(28), supportCount = supportDds.readUInt32LE(140);
  const supportStride = Array.from({ length: supportMips }, (_, i) => Math.max(1, supportSize >> i) ** 2 * 4).reduce((a, b) => a + b, 0);
  if (supportDds.toString('ascii', 0, 4) !== 'DDS ' || supportDds.readUInt32LE(128) !== 28 ||
      supportDds.readUInt32LE(12) !== supportSize || supportDds.readUInt32LE(16) !== supportSize ||
      148 + supportCount * supportStride !== supportDds.length) throw Error('Unexpected support-icon DDS format');
  const supportBlock = assets.match(/\["gem-icons_108_108_RGBA\.dds\.zst"\]=\{([\s\S]*?)\n\t\t\}/)?.[1] ?? '';
  const supportIcons = new Map([...supportBlock.matchAll(/\["([^"]+)"\]=(\d+)/g)].map(m => [m[1].toLowerCase().split('/').pop(), Number(m[2]) - 1]));
  // Legacy asset filenames are preserved in the current gem variant identifiers in Gems.lua.
  const supportAssetByVariant = {
    DangerousResolveSupport: 'dangerousresolvesupportgem.dds',
    DeadlyCurrentSupport: 'deadlycurrentsupportgem.dds',
    EmpoweredSparksSupport: 'empoweredsparkssupportgem.dds'
  };
  for (const def of defs) for (const entry of def.matchAll(/^skills\["([^"]+)"\] = \{\r?\n([\s\S]*?)^\}/gm)) {
    const icon = field(entry[2], 'icon');
    if (icon) iconPaths.set(entry[1], icon.toLowerCase());
    const section = entry[2].match(/^\tlevels = \{\r?\n([\s\S]*?)^\t\},/m)?.[1];
    if (!section) continue;
    const levels = {};
    for (const row of section.matchAll(/^\t\t\[(\d+)\] = \{([^\n]+)$/gm)) {
      const level = row[2].match(/\blevelRequirement = (\d+)\b/)?.[1];
      if (level !== undefined) levels[row[1]] = Number(level);
    }
    if (Object.keys(levels).length) levelTables.set(entry[1], levels);
  }
  const output = [];
  const seen = new Set();
  for (const gem of gems.matchAll(/^\t\["([^"]+)"\] = \{\r?\n([\s\S]*?)^\t\},?$/gm)) {
    const body = gem[2].replace(/^\t/gm, '');
    const name = field(body, 'name'), effect = field(body, 'grantedEffectId');
    if (!name || seen.has(gem[1])) continue;
    seen.add(gem[1]);
    const type = field(body, 'gemType');
    const variant = field(body, 'variantId');
    const special = Object.hasOwn(supportAssetByVariant, variant ?? '')
      ? supportIcons.get(supportAssetByVariant[variant]) : undefined;
    const icon = special !== undefined && special >= 0 && special < supportCount
      ? count + special : iconId.get(iconPaths.get(effect));
    const levels = levelTables.get(effect);
    const requirements = levels ? Object.fromEntries(Object.entries(levels).map(([gemLevel, level]) => [
      gemLevel, { level,
        str: gemStatRequirement(level, field(body, 'reqStr'), type === 'Support'),
        dex: gemStatRequirement(level, field(body, 'reqDex'), type === 'Support'),
        int: gemStatRequirement(level, field(body, 'reqInt'), type === 'Support')
      }
    ])) : undefined;
    output.push({
      id: gem[1], name, type, tier: field(body, 'Tier') || undefined,
      tags: field(body, 'tagString'), weapon: field(body, 'weaponRequirements'),
      persistent: /^\t\tpersistent = true,/m.test(body) || undefined,
      requirements,
      icon: icon !== undefined && icon >= 0 && icon < count + supportCount ? icon : undefined
    });
  }
  if (output.length < 500 || !output.some(g => g.name === 'Lightning Spear' && g.icon !== undefined && g.tier === 3)) throw Error('Incomplete gem catalog');
  const rows = Math.ceil((count + supportCount) / columns), height = rows * tile;
  const rgba = Buffer.alloc(width * height * 4);
  for (const i of new Set(output.flatMap(g => g.icon === undefined ? [] : [g.icon]))) {
    const x = (i % columns) * tile, y = Math.floor(i / columns) * tile;
    if (i < count) writeBC1(dds, 148 + i * stride, rgba, width, x, y);
    else {
      const start = 148 + (i - count) * supportStride;
      for (let py = 0; py < tile; py++) for (let px = 0; px < tile; px++) {
        const dx = Math.floor((px + .5) * supportSize / tile), dy = Math.floor((py + .5) * supportSize / tile);
        const dst = ((y + py) * width + x + px) * 4;
        const src = start + (dy * supportSize + dx) * 4;
        supportDds.copy(rgba, dst, src, src + 4);
      }
    }
  }
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'catalog.json'), JSON.stringify({ tag: TAG, columns, rows, gems: output }) + '\n');
  fs.writeFileSync(path.join(out, 'icons.png'), image({ width, height, rgba }));
  if (!fs.existsSync(path.join(out, 'LICENSE-PoB.md'))) fs.writeFileSync(path.join(out, 'LICENSE-PoB.md'), license);
  if (!fs.existsSync(path.join(out, 'NOTICE.md'))) fs.writeFileSync(path.join(out, 'NOTICE.md'), '# Gem gallery data\n\nOriginal gem metadata and artwork © Grinding Gear Games. Converted from the public Path of Building Community PoE2 export ' + TAG + ':\n' + ROOT.replace('raw.githubusercontent.com', 'github.com').replace('/' + TAG + '/', '/tree/' + TAG) + '\n');
  console.log(output.length + ' gems, ' + output.filter(g => g.icon !== undefined).length + ' with indexed icons, ' + columns + '×' + rows + ' atlas');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
