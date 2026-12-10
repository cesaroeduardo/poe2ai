import React, { memo, useEffect, useId, useMemo, useRef, useState } from "react";
import type { ImportedDotBuild, PobSkillSet } from "../shared/dotbuild";
import catalogFile from "../vendor/pob2-skills/catalog.json";
import iconSheet from "../vendor/pob2-skills/icons.png";
import skillNames from "../vendor/guia/skills-seed.json";
import { launchSkillEntries, POE2_LAUNCH_GEMS } from "../shared/poe2-launch-gems";
import { EmptyState } from "./EmptyState";
import { resolveItemIconUrl } from "../shared/item-icons";
import { getSupportGemIconUrl } from "../shared/support-gem-icons";
import { TuffSearchField, TuffSelect } from "./FormControls";
import "./build-skills.css";

type SkillRequirements = { level?: number; str?: number; dex?: number; int?: number };
type ImportedGem = PobSkillSet["groups"][number]["gems"][number];
type Gem = {
  id: string; name: string; tier?: number; type?: string;
  tags?: string; weapon?: string; persistent?: boolean; icon?: number;
  requirements?: Record<string, SkillRequirements>;
  className?: "Duelist" | "Shadow";
  ascendancy?: "Knight" | "Infiltrator";
  grant?: "ascendancy" | "weapon";
  iconUrl?: string;
  partialRequirements?: boolean;
  previewOnly?: boolean;
};
type Entry = {
  key: string; name: string; heading?: string; meta?: Gem; stats?: ImportedGem;
  active?: boolean; sockets?: ImportedGem[];
};

const catalog = catalogFile as { gems: Gem[]; columns: number; rows: number; tag: string };
const { columns, rows } = catalog;
const normalized = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/’/g, "'").trim();
const translated = new Map(skillNames.skills.map(skill => [normalized(skill.en), skill.pt]));
for (const skill of launchSkillEntries()) {
  const key = normalized(skill.en);
  if (!translated.has(key)) translated.set(key, skill.pt);
}
const catalogNames = new Set(catalog.gems.map(gem => normalized(gem.name)));
const gems: Gem[] = [
  ...catalog.gems,
  ...POE2_LAUNCH_GEMS.filter(gem => !catalogNames.has(normalized(gem.name))).map(gem => ({
    id: gem.id,
    name: gem.name,
    type: gem.type,
    tier: gem.tier,
    tags: gem.tags,
    weapon: gem.weapon,
    persistent: gem.persistent,
    requirements: gem.requirements,
    className: gem.className,
    ascendancy: gem.ascendancy,
    grant: gem.grant,
    iconUrl: gem.iconUrl,
    partialRequirements: true,
    previewOnly: gem.previewOnly
  }))
];
const gemsById = new Map(gems.map(gem => [normalized(gem.id), gem]));
const gemsByName = new Map(gems.map(gem => [normalized(gem.name), gem]));
for (const gem of gems) {
  const pt = translated.get(normalized(gem.name));
  if (pt && !gemsByName.has(normalized(pt))) gemsByName.set(normalized(pt), gem);
}
function findGem(name: string) {
  const key = normalized(name);
  // These skills use a shared official effect and art, with names filled by the build.
  return gemsByName.get(key) ?? gemsById.get(key)
    ?? (/^(?:companion|companheiro)\s*:\s*.+$/.test(key) ? gemsByName.get("companion: {0}") : undefined)
    ?? (/^(?:spectre|espectro)\s*:\s*.+$/.test(key) ? gemsByName.get("spectre: {0}") : undefined);
}
const cleanCatalogName = (name: string) => name.replace(/:\s*\{0\}$/, "");
const CATEGORIES = [
  ["Duelist", "Duelista", "⚔"], ["Shadow", "Sombra", "↗"],
  ["Ascendancy", "Ascendência", "✦"], ["Trap", "Armadilha", "◇"],
  ["Spear", "Lança", "↗"], ["Bow", "Arco", "⌁"], ["Quarterstaff", "Bastão", "╱"],
  ["Dagger", "Adaga", "†"], ["Elemental", "Elemental", "✧"], ["Occult", "Oculta", "✦"],
  ["Primal", "Primal", "❋"], ["Flail", "Mangual", "⚒"], ["Mace", "Maça", "⚒"],
  ["Axe", "Machado", "◈"], ["Crossbow", "Besta", "⌑"], ["Sword", "Espada", "†"],
  ["Spirit", "Espírito", "◎"], ["Support", "Suporte", "◇"], ["Other", "Outras", "◉"]
] as const;
type Category = typeof CATEGORIES[number][0];

const WEAPON_ART: Partial<Record<Category, string>> = {
  Spear: "Hardwood Spear", Bow: "Crude Bow", Quarterstaff: "Wrapped Quarterstaff", Dagger: "Parrying Dagger",
  Flail: "Splintered Flail", Mace: "Lumen Mace", Axe: "Battle Axe", Crossbow: "Makeshift Crossbow", Sword: "Shortsword",
  Spirit: "Uncut Spirit Gem", Support: "Uncut Support Gem", Other: "Uncarved Gemstone"
};
const SKILL_ART: Partial<Record<Category, string>> = { Duelist: "Cyclone", Shadow: "Ethereal Knives", Elemental: "Fireball", Occult: "Contagion", Primal: "Pounce" };


function classifyByKind(gem?: Gem): Category[] {
  if (!gem) return ["Other"];
  if (gem.type === "Support") return ["Support"];
  if (gem.persistent) return ["Spirit"];
  const categories = CATEGORIES.filter(([key]) =>
    !["Elemental", "Occult", "Primal", "Spirit", "Other", "Support", "Duelist", "Shadow", "Ascendancy"].includes(key) &&
    gem.weapon?.toLowerCase().includes(key.toLowerCase())
  ).map(([key]) => key);
  if (categories.length) return categories;
  if (gem.type === "Shapeshift" || /talisman/i.test(gem.weapon ?? "") || /\bplant\b/i.test(gem.tags ?? "")) return ["Primal"];
  if (gem.type === "Minion" || /\b(chaos|curse|minion)\b/i.test(gem.tags ?? "")) return ["Occult"];
  if (gem.type === "Spell" && /\b(fire|cold|lightning|elemental)\b/i.test(gem.tags ?? "")) return ["Elemental"];
  return ["Other"];
}
function classify(gem?: Gem): Category[] {
  const categories = classifyByKind(gem);
  if (gem?.className) categories.push(gem.className);
  if (gem?.ascendancy) categories.push("Ascendancy");
  return categories;
}
const affinity = (gem?: Gem): string => classifyByKind(gem)[0] ?? "Other";
const allEntries: Entry[] = gems.map(meta => ({ key: meta.id, name: cleanCatalogName(meta.name), meta }))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

function importedEntries(set?: PobSkillSet): Entry[] {
  return (set?.groups ?? []).flatMap((group, index) => {
    const firstSkill = group.gems.findIndex(g => findGem(g.name)?.type !== "Support");
    const primaryIndex = Math.max(0, firstSkill);
    const primary = group.gems[primaryIndex];
    if (!primary) return [];
    return [{
      key: "build-" + index, name: primary.name, meta: findGem(primary.name), stats: primary,
      active: group.enabled && primary.enabled,
      heading: group.label !== primary.name ? group.label : undefined,
      sockets: group.gems.filter((_, idx) => idx !== primaryIndex).map(gem => group.enabled ? gem : { ...gem, enabled: false })
    }];
  });
}

function titlePT(entry: Entry) { return entry.meta ? translated.get(normalized(entry.meta.name)) ?? entry.name : entry.name; }
function match(entry: Entry, query: string) {
  return !query || normalized([entry.name, entry.heading, titlePT(entry), entry.meta?.name, entry.meta?.tags, entry.meta?.ascendancy, entry.meta?.className,
    entry.sockets?.map(gem => gem.name).join(" ")].filter(Boolean).join(" ")).includes(query);
}
function tierLabel(tier: number) {
  const roman = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX"];
  return tier ? roman[tier] ?? String(tier) : "–";
}

const supportIconUrl = resolveItemIconUrl({ base: "Uncut Support Gem" });

const GemIcon = memo(function GemIcon({ gem, small = false }: { gem?: Gem; small?: boolean }) {
  const index = gem?.icon;
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const [failedUrl, setFailedUrl] = useState<string>();
  const iconUrl = gem?.type === "Support" ? getSupportGemIconUrl(gem.id) ?? gem.iconUrl : gem?.iconUrl;
  const pos = index === undefined ? undefined : {
    backgroundImage: "url(" + iconSheet + ")",
    backgroundSize: (columns * 100) + "% " + (rows * 100) + "%",
    backgroundPosition: ((index % columns) / Math.max(1, columns - 1) * 100) + "% " +
      (Math.floor(index / columns) / Math.max(1, rows - 1) * 100) + "%"
  };
  return <span aria-hidden="true" className={"gem-gallery-icon" + (small ? " is-small" : "")} data-affinity={affinity(gem)}>
    {pos ? <span className="gem-gallery-sprite" style={pos} />
      : iconUrl && failedUrl !== iconUrl
        ? <img className="gem-gallery-launch-art" src={iconUrl} loading="lazy" referrerPolicy="no-referrer" alt="" onError={() => setFailedUrl(iconUrl)} />
      : gem?.type === "Support" && supportIconUrl && !fallbackFailed
        ? <img className="gem-gallery-support-art" src={supportIconUrl} loading="lazy" referrerPolicy="no-referrer"
            alt="" title="Arte genérica de gema de suporte" onError={() => setFallbackFailed(true)} />
        : <span className="gem-gallery-fallback">{gem?.type === "Support" ? "◇" : "✦"}</span>}
  </span>;
});

export function BuildGemIcon({ name }: { name: string }) {
  return <GemIcon gem={findGem(name)} small />;
}

const WEAPON_REQUIREMENT_NAMES: Record<string, string> = {
  "Any Martial Weapon": "Qualquer arma marcial",
  "Any Melee Martial Weapon": "Qualquer arma marcial corpo a corpo",
  "Any non-Talisman Martial Weapon": "Qualquer arma marcial, exceto talismãs",
  "Any non-Talisman Melee Martial Weapon": "Qualquer arma marcial corpo a corpo, exceto talismãs",
  "Any Melee Martial Weapon or Unarmed": "Arma marcial corpo a corpo ou desarmado",
  "One Hand Mace": "Maça de uma mão", "Two Hand Mace": "Maça de duas mãos",
  Swords: "Espadas", Daggers: "Adagas", "Dual Swords": "Duas espadas", "Dual Daggers": "Duas adagas",
  "One Hand Sword": "Espada de uma mão", "Two Hand Sword": "Espada de duas mãos",
  "Armoured Shield": "Escudo blindado", "Any Shield": "Qualquer escudo",
  Talisman: "Talismã", Unarmed: "Desarmado"
};
function weaponRequirement(weapon?: string) {
  return weapon?.split(",").map(part => {
    const name = part.trim();
    return WEAPON_REQUIREMENT_NAMES[name] ?? CATEGORIES.find(([key]) => key === name)?.[1] ?? name;
  }).join(" / ");
}

function GemRequirements({ gem, importedLevel }: { gem?: Gem; importedLevel?: number }) {
  const rows = gem?.requirements;
  const levels = rows ? Object.keys(rows).map(Number).filter(Number.isFinite).sort((a, b) => a - b) : [];
  const firstLevel = levels[0];
  const firstCutLevel = gem?.type !== "Support" && gem?.tier ? levels.find(level => level >= gem.tier!) : undefined;
  const atGemLevel = importedLevel ?? firstCutLevel ?? firstLevel;
  const stats = atGemLevel && rows?.[String(atGemLevel)] || undefined;
  const pairs = [
    ["Nível do personagem", stats?.level],
    ["Força", stats?.str],
    ["Destreza", stats?.dex],
    ["Inteligência", stats?.int]
  ] as const;
  const known = pairs.filter(([, value]) => Number(value) > 0);
  const weapon = weaponRequirement(gem?.weapon);
  return <section className="gem-gallery-requirements" aria-label="Requisitos da gema">
    <h3>Requisitos</h3>
    {!!atGemLevel && <p>Gema no nível {atGemLevel}</p>}
    {known.length || weapon ? <dl>
      {known.map(([label, value]) => <React.Fragment key={label}><dt>{label}</dt><dd>{value}</dd></React.Fragment>)}
      {weapon && <><dt>Arma</dt><dd>{weapon}</dd></>}
    </dl> : <p>{stats ? "Sem requisitos de nível ou atributos neste nível." : "O catálogo não informa os requisitos para esta gema."}</p>}
    {!stats && weapon && <p>O catálogo não informa o nível de personagem nem os atributos para este nível da gema.</p>}
  </section>;
}

function GalleryNavIcon({ base, skill, fallback }: { base?: string; skill?: string; fallback: string }) {
  const url = base && resolveItemIconUrl({ base });
  const [failed, setFailed] = useState(false);
  const gem = skill ? findGem(skill) : undefined;
  return <span className="gem-gallery-nav-art" aria-hidden="true">
    {url && !failed ? <img src={url} alt="" width={22} height={22} referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      : gem?.icon !== undefined || gem?.iconUrl ? <GemIcon gem={gem} small /> : fallback}
  </span>;
}

export function lookupGemRequirement(name: string, level = 1) {
  const gem = findGem(name);
  if (!gem) return null;
  const rows = gem.requirements;
  if (!rows) return { persistent: Boolean(gem.persistent) };
  const exact = rows[String(level)];
  if (exact) return { ...exact, persistent: Boolean(gem.persistent) };
  if (gem.partialRequirements) return { persistent: Boolean(gem.persistent) };
  const levels = Object.keys(rows).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  const nearest = levels.find((l) => l >= level) ?? levels[levels.length - 1];
  const stats = nearest !== undefined ? rows[String(nearest)] : undefined;
  return { ...(stats ?? {}), persistent: Boolean(gem.persistent) };
}

export function getGemDisplayTitle(name: string): string {
  const gem = findGem(name);
  return gem ? translated.get(normalized(gem.name)) ?? cleanCatalogName(gem.name) : name;
}

export function isGemSupport(name: string): boolean {
  return findGem(name)?.type === "Support";
}

export function isGemPersistent(name: string): boolean {
  return Boolean(findGem(name)?.persistent);
}

export default function BuildSkills({
  build,
  onClose,
  pickMode
}: {
  build: ImportedDotBuild;
  onClose: () => void;
  pickMode?: {
    kind: "skill" | "support";
    heading?: string;
    onPick: (gemName: string) => void;
  };
}) {
  const sets = build.skillSets ?? [];
  const [id, setId] = useState(() => sets.find(s => s.id === build.activeSkillSet)?.id ?? sets[0]?.id ?? "");
  const [scope, setScope] = useState<"build" | "catalog">(pickMode ? "catalog" : "build");
  const [category, setCategory] = useState<Category | null>(pickMode?.kind === "support" ? "Support" : null);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(72);
  const [selected, setSelected] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    const window = dialog.current;
    if (window && !window.open) window.showModal();
    closeButton.current?.focus();
  }, []);

  const currentSet = sets.find(s => s.id === id) ?? sets[0];
  const built = useMemo(() => importedEntries(currentSet), [currentSet]);
  const used = useMemo(() => new Map(built.flatMap(entry =>
    [entry.stats, ...(entry.sockets ?? [])].flatMap(gem => {
      if (!gem) return [];
      const meta = findGem(gem.name);
      return [[meta?.id ?? normalized(gem.name), gem] as const];
    })
  )), [built]);
  const filtered = useMemo(() => (scope === "build" ? built : allEntries).filter(entry =>
    (!pickMode || (!entry.meta?.grant && !entry.meta?.previewOnly)) &&
    (!pickMode || (pickMode.kind === "support" ? entry.meta?.type === "Support" : entry.meta?.type !== "Support")) &&
    (!category || classify(entry.meta).includes(category)) && match(entry, normalized(query))
  ).slice().sort((a, b) => (a.meta?.tier || Infinity) - (b.meta?.tier || Infinity)), [scope, built, category, query, pickMode]);
  const bands = useMemo(() => {
    const map = new Map<number, Entry[]>();
    for (const entry of filtered.slice(0, limit)) {
      const tier = entry.meta?.tier ?? 0;
      const items = map.get(tier) ?? [];
      items.push(entry);
      map.set(tier, items);
    }
    return [...map];
  }, [filtered, limit]);
  const detail = filtered.find(item => item.key === selected);
  const currentCategory = CATEGORIES.find(([key]) => key === category);
  const filterText = scope === "build" ? currentSet?.title ?? "Gemas da build" : currentCategory?.[1] ?? "Todas as gemas";
  function changeView(next: "build" | "catalog", kind: Category | null = null) {
    setScope(next); setCategory(kind); setSelected(null); setLimit(72);
    content.current?.scrollTo({ top: 0 });
  }
  function changeQuery(value: string) { setQuery(value); setLimit(72); setSelected(null); content.current?.scrollTo({ top: 0 }); }

  return <dialog ref={dialog} className="gem-gallery-dialog" aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="gem-gallery tuff-shell" aria-label="Visão das gemas">
      <header className="gem-gallery-header">
        <div>
          <h2 id={titleId}>{pickMode ? (pickMode.kind === "support" ? "Lapidar gema de suporte" : "Lapidar gema de habilidade") : "Skills e gemas"}</h2>
          <p>{pickMode?.heading ?? build.name}</p>
        </div>
        <TuffSearchField aria-label="Buscar gemas" placeholder="Buscar gemas" value={query}
          onChange={event => changeQuery(event.target.value)} onClear={() => changeQuery("")} />
        <button ref={closeButton} type="button" className="stg-close-btn" aria-label="Fechar skills e gemas" onClick={onClose}>×</button>
      </header>
      <div className="gem-gallery-body">
        <aside className="gem-gallery-sidebar tuff-panel">
          <div className="gem-gallery-modes" role="group" aria-label="Visão de gemas">
            <button type="button" aria-pressed={scope === "build"} onClick={() => changeView("build")}><GalleryNavIcon base="Gemcutter's Prism" fallback="✦" />Gemas da build</button>
            <button type="button" aria-pressed={scope === "catalog" && !category} onClick={() => changeView("catalog")}><GalleryNavIcon base="Uncut Skill Gem" fallback="◇" />Todas as gemas</button>
          </div>
          {sets.length > 1 && <TuffSelect aria-label="Conjunto de gemas" value={currentSet?.id ?? ""} onChange={event => {
            setId(event.target.value); changeView("build");
          }}>{sets.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}</TuffSelect>}
          <nav className="gem-gallery-categories" aria-label="Categorias do catálogo">
            {CATEGORIES.map(([key, label, glyph]) => <button key={key} data-affinity={key} type="button"
              aria-pressed={scope === "catalog" && category === key} onClick={() => changeView("catalog", key)}>
              <GalleryNavIcon base={WEAPON_ART[key]} skill={SKILL_ART[key]} fallback={glyph} />{label}
            </button>)}
          </nav>
        </aside>
        <main className="gem-gallery-main tuff-panel">
          <div className="gem-gallery-caption"><strong>{filterText}</strong>
            <span role="status">{filtered.length} {filtered.length === 1 ? "gema" : "gemas"}</span></div>
          <div className="gem-gallery-scroll" ref={content}>
            {!filtered.length && <EmptyState compact title={query ? "Nenhuma gema encontrada" : scope === "build" ? "Nenhuma gema importada" : "Nenhuma gema nesta categoria"}
              description={query ? "Tente outro nome ou palavra-chave." : scope === "build" ? "Reimporte a build para ver os grupos de gemas ou abra o catálogo." : "Explore outra categoria no menu."} />}
            {bands.map(([tier, entries]) => <section className="gem-gallery-band" key={tier} aria-label={tier ? "Tier " + tier : "Tier não informado"}>
              <h3 className="gem-gallery-tier" title={tier ? "Tier " + tier : "Tier não informado"}>{tierLabel(tier)}</h3>
              <div className="gem-gallery-grid">
                {entries.map(entry => {
                  const isUsed = scope === "catalog" && used.has(entry.meta?.id ?? normalized(entry.name));
                  return <button key={entry.key} type="button" className="gem-gallery-card"
                    data-affinity={affinity(entry.meta)} data-muted={entry.active === false || undefined}
                    aria-pressed={entry.key === selected}
                    onClick={() => setSelected(entry.key === selected ? null : entry.key)}
                    onDoubleClick={() => {
                      if (pickMode) {
                        pickMode.onPick(entry.meta?.name ? cleanCatalogName(entry.meta.name) : entry.name);
                      }
                    }}>
                    {isUsed && <span className="gem-gallery-card-badge" title="Na build" aria-label="Na build">✓</span>}
                    {entry.active === false && <span className="gem-gallery-card-badge is-disabled" title="Desativada na build" aria-label="Desativada na build">–</span>}
                    <GemIcon gem={entry.meta} />
                    <strong>{titlePT(entry)}</strong>
                    <small>{entry.stats?.level ? "Nv. " + entry.stats.level : entry.meta?.type === "Support" ? "Suporte" : entry.meta?.persistent ? "Espírito" : entry.meta?.weapon ? classify(entry.meta).map(key => CATEGORIES.find(c => c[0] === key)?.[1]).filter(t => t !== "Outras").join(" / ") || "Habilidade" : "Habilidade"}</small>
                    {!!entry.sockets?.length && <span className="gem-gallery-card-sockets" title={entry.sockets.map(gem => gem.name).join(", ")}>
                      {entry.sockets.slice(0, 5).map((gem, order) => <span key={order} data-affinity={affinity(findGem(gem.name))} data-muted={!gem.enabled || undefined} />)}
                      {entry.sockets.length > 5 && <small>+{entry.sockets.length - 5}</small>}
                    </span>}
                  </button>;
                })}
              </div>
            </section>)}
            {filtered.length > limit && <button type="button" className="btn gem-gallery-more" onClick={() => setLimit(n => n + 72)}>Mostrar mais</button>}
          </div>
          {detail && <aside className="gem-gallery-detail" aria-label="Detalhes da gema">
            <button type="button" className="stg-close-btn" aria-label="Fechar detalhes da gema" onClick={() => setSelected(null)}>×</button>
            <div className="gem-gallery-detail-title"><GemIcon gem={detail.meta} /><div><strong>{titlePT(detail)}</strong>
              {detail.meta?.name && !detail.meta.name.includes("{0}") && titlePT(detail) !== detail.meta.name && <small>{detail.meta.name}</small>}
              {detail.heading && <small>Grupo: {detail.heading}</small>}
              {detail.meta?.ascendancy && <small>Concedida por {detail.meta.ascendancy}</small>}
              {detail.meta?.grant === "weapon" && <small>Habilidade concedida pela arma</small>}
              {detail.meta?.previewOnly && <small>Prévia. Disponibilidade ainda não confirmada.</small>}
            </div></div>
            <p>{[
              detail.meta?.tier ? "Tier " + tierLabel(detail.meta.tier) : null,
              detail.stats?.level ? "Nv. " + detail.stats.level : null,
              detail.stats?.quality !== undefined ? "Qualidade " + detail.stats.quality + "%" : null,
              detail.active === false ? "Desativada na build" : detail.stats ? "Na build" : null
            ].filter(Boolean).join(" · ")}</p>
            {detail.meta?.tags && <p>{detail.meta.tags}</p>}
            {pickMode && (
              <div className="character-build-actions" style={{ justifyContent: "flex-start", margin: "6px 0" }}>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => pickMode.onPick(detail.meta?.name ? cleanCatalogName(detail.meta.name) : detail.name)}
                >
                  {pickMode.kind === "support" ? "Adicionar suporte" : "Adicionar skill à build"}
                </button>
              </div>
            )}
            <GemRequirements gem={detail.meta} importedLevel={detail.stats?.level} />
            {!!detail.sockets?.length && <ul className="gem-gallery-supports" aria-label="Gemas vinculadas">
              {detail.sockets.map((gem, index) => <li key={index} data-muted={!gem.enabled || undefined}>
                <GemIcon gem={findGem(gem.name)} small />
                <span>{titlePT({ key: "", name: gem.name, meta: findGem(gem.name) })}</span>
                <small>{[gem.level ? "Nv. " + gem.level : null, gem.quality ? "+" + gem.quality + "%" : null,
                  !gem.enabled ? "Desativada" : null].filter(Boolean).join(" · ")}</small>
              </li>)}
            </ul>}
          </aside>}
        </main>
      </div>
    </section>
  </dialog>;
}
