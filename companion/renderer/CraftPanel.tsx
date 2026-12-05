import React, { useEffect, useMemo, useState } from "react";
import {
  applyCraftStep,
  calculateCraftOdds,
  CRAFT_ACTION_COST_EX,
  getModPoolForCategory,
  type CraftAction,
  type CraftItemState,
  type CraftOmen
} from "../shared/craft-sim";
import { resolveItemIconUrl } from "../shared/item-icons";
import type { CompanionCopiedItem } from "../shared/types";
import { CurrencyAmount, CurrencyIcon } from "./CurrencyIcon";
import { KeyCombo } from "./KeyHint";
import { TuffPanel, TuffShell, TuffShellHeader } from "./Surface";
import { playUiSound } from "./ui-sounds";

type MaterialDef = {
  id: CraftAction;
  label: string;
  short: string;
  desc: string;
  iconKey: string;
  group: "orbs" | "abyss" | "essences";
};

const MATERIALS: MaterialDef[] = [
  {
    id: "transmutation",
    label: "Orb of Transmutation",
    short: "Transmute",
    desc: "Transforma um item Normal em Magic com 1 mod aleatório.",
    iconKey: "transmutation",
    group: "orbs"
  },
  {
    id: "augmentation",
    label: "Orb of Augmentation",
    short: "Augment",
    desc: "Adiciona um 2º mod a um item Magic com espaço livre.",
    iconKey: "augmentation",
    group: "orbs"
  },
  {
    id: "regal",
    label: "Regal Orb",
    short: "Regal",
    desc: "Promove um item Magic para Rare adicionando 1 novo mod.",
    iconKey: "regal",
    group: "orbs"
  },
  {
    id: "exalted",
    label: "Exalted Orb",
    short: "Exalted",
    desc: "Adiciona 1 novo mod aleatório a um item Rare com afixo livre.",
    iconKey: "exalted",
    group: "orbs"
  },
  {
    id: "chaos",
    label: "Chaos Orb",
    short: "Chaos",
    desc: "No PoE2, remove 1 mod aleatório de um Rare e adiciona 1 novo mod.",
    iconKey: "chaos",
    group: "orbs"
  },
  {
    id: "annulment",
    label: "Orb of Annulment",
    short: "Annul",
    desc: "Remove 1 mod aleatório do item Magic ou Rare.",
    iconKey: "annulment",
    group: "orbs"
  },
  {
    id: "vaal",
    label: "Vaal Orb",
    short: "Vaal",
    desc: "Corrompe o item de forma imprevisível, bloqueando alterações futuras.",
    iconKey: "vaal",
    group: "orbs"
  },
  {
    id: "abyss_jawbone",
    label: "Preserved Jawbone",
    short: "Jawbone",
    desc: "Desecrate (Abyss): adiciona 1 mod Abissal a uma Arma Rare.",
    iconKey: "Preserved Jawbone",
    group: "abyss"
  },
  {
    id: "abyss_rib",
    label: "Preserved Rib",
    short: "Rib",
    desc: "Desecrate (Abyss): adiciona 1 mod Abissal a Armadura / Elmo / Luvas / Botas Rare.",
    iconKey: "Preserved Rib",
    group: "abyss"
  },
  {
    id: "abyss_collarbone",
    label: "Preserved Collarbone",
    short: "Collar",
    desc: "Desecrate (Abyss): adiciona 1 mod Abissal a Anel / Amuleto / Cinto Rare.",
    iconKey: "Preserved Collarbone",
    group: "abyss"
  },
  {
    id: "abyss_ancient_jawbone",
    label: "Ancient Jawbone",
    short: "Anc. Jaw",
    desc: "Desecrate Ancestral (T1–T2): adiciona 1 mod Abissal de alto tier em Arma Rare.",
    iconKey: "Ancient Jawbone",
    group: "abyss"
  },
  {
    id: "abyss_ancient_rib",
    label: "Ancient Rib",
    short: "Anc. Rib",
    desc: "Desecrate Ancestral (T1–T2): adiciona 1 mod Abissal de alto tier em Armadura/Botas Rare.",
    iconKey: "Ancient Rib",
    group: "abyss"
  },
  {
    id: "abyss_ancient_collarbone",
    label: "Ancient Collarbone",
    short: "Anc. Col",
    desc: "Desecrate Ancestral (T1–T2): adiciona 1 mod Abissal de alto tier em Joias Rare.",
    iconKey: "Ancient Collarbone",
    group: "abyss"
  },
  {
    id: "essence_life",
    label: "Essence of the Body",
    short: "Life",
    desc: "Garante Vida Máxima ao promover Normal→Magic ou Magic→Rare.",
    iconKey: "Essence of the Body",
    group: "essences"
  },
  {
    id: "essence_fire",
    label: "Essence of Flames",
    short: "Fire",
    desc: "Garante Resistência a Fogo ao promover o item.",
    iconKey: "Essence of Flames",
    group: "essences"
  },
  {
    id: "essence_cold",
    label: "Essence of Ice",
    short: "Cold",
    desc: "Garante Resistência a Gelo ao promover o item.",
    iconKey: "Essence of Ice",
    group: "essences"
  },
  {
    id: "essence_lightning",
    label: "Essence of Electricity",
    short: "Light",
    desc: "Garante Resistência a Raio ao promover o item.",
    iconKey: "Essence of Electricity",
    group: "essences"
  },
  {
    id: "essence_phys",
    label: "Essence of Abrasion",
    short: "Phys",
    desc: "Garante % Dano Físico ou Dano Físico Adicional.",
    iconKey: "Essence of Abrasion",
    group: "essences"
  },
  {
    id: "essence_speed",
    label: "Essence of Haste",
    short: "Speed",
    desc: "Garante Velocidade de Movimento / Ataque / Conjuração.",
    iconKey: "Essence of Haste",
    group: "essences"
  }
];

const OMENS: Array<{ id: Exclude<CraftOmen, "none">; label: string; iconKey: string; desc: string }> = [
  {
    id: "whittling",
    label: "Omen of Whittling",
    iconKey: "Omen of Whittling",
    desc: "Próximo Chaos remove o mod de menor nível (tier mais baixo)."
  },
  {
    id: "dextral_exalt",
    label: "Dextral Exaltation",
    iconKey: "Omen of Dextral Exaltation",
    desc: "Próximo Exalted adiciona obrigatoriamente um Sufixo."
  },
  {
    id: "sinistral_exalt",
    label: "Sinistral Exaltation",
    iconKey: "Omen of Sinistral Exaltation",
    desc: "Próximo Exalted adiciona obrigatoriamente um Prefixo."
  },
  {
    id: "dextral_annul",
    label: "Dextral Annulment",
    iconKey: "Omen of Dextral Annulment",
    desc: "Próximo Annulment remove obrigatoriamente um Sufixo."
  },
  {
    id: "sinistral_annul",
    label: "Sinistral Annulment",
    iconKey: "Omen of Sinistral Annulment",
    desc: "Próximo Annulment remove obrigatoriamente um Prefixo."
  },
  {
    id: "dextral_necromancy",
    label: "Dextral Necromancy",
    iconKey: "Omen of Dextral Necromancy",
    desc: "Próximo Osso do Abismo adiciona obrigatoriamente um Sufixo."
  },
  {
    id: "sinistral_necromancy",
    label: "Sinistral Necromancy",
    iconKey: "Omen of Sinistral Necromancy",
    desc: "Próximo Osso do Abismo adiciona obrigatoriamente um Prefixo."
  },
  {
    id: "light",
    label: "Omen of Light",
    iconKey: "Omen of Light",
    desc: "Próximo Annulment remove apenas um mod Desecrated (Abyss)."
  }
];

function makeInitialItem(category: CraftItemState["category"], itemLevel = 82): CraftItemState {
  const names: Record<CraftItemState["category"], string> = {
    weapon: "Dualstring Bow",
    armour: "Expert Hexer's Robe",
    jewellery: "Breach Ring",
    boots: "Expert Laced Boots"
  };
  return {
    name: names[category],
    baseType: names[category],
    category,
    itemLevel,
    rarity: "Normal",
    corrupted: false,
    mods: [],
    spentExalted: 0,
    steps: ["Base criada (Normal)"]
  };
}

function getBlockedReason(action: CraftAction, item: CraftItemState): string | null {
  if (item.corrupted) return "Item corrompido";
  const preCount = item.mods.filter((m) => m.affix === "prefix").length;
  const sufCount = item.mods.filter((m) => m.affix === "suffix").length;
  const isEssence = action.startsWith("essence_");

  if (action === "transmutation") {
    return item.rarity !== "Normal" ? "Requer item Normal" : null;
  }
  if (action === "augmentation") {
    if (item.rarity !== "Magic") return "Requer item Magic";
    if (item.mods.length >= 2) return "Magic já tem 2 mods";
    return null;
  }
  if (action === "regal") {
    return item.rarity !== "Magic" ? "Requer item Magic" : null;
  }
  if (action === "exalted") {
    if (item.rarity !== "Rare") return "Requer item Rare";
    if (preCount >= 3 && sufCount >= 3) return "Item cheio (6/6 mods)";
    return null;
  }
  if (action === "chaos") {
    if (item.rarity !== "Rare") return "Requer item Rare";
    if (item.mods.length === 0) return "Sem mods para trocar";
    return null;
  }
  if (action === "annulment") {
    if (item.rarity === "Normal" || item.mods.length === 0) return "Sem mods para remover";
    return null;
  }
  if (isEssence) {
    if (item.rarity === "Rare") return "Essência requer Normal ou Magic";
    return null;
  }
  if (action.startsWith("abyss_")) {
    if (item.rarity !== "Rare") return "Requer item Rare";
    if (action.includes("jawbone") && item.category !== "weapon") return "Apenas em Armas";
    if (action.includes("rib") && item.category !== "armour" && item.category !== "boots") {
      return "Apenas em Armadura / Botas";
    }
    if (action.includes("collarbone") && item.category !== "jewellery") return "Apenas em Joias";
    if (preCount >= 3 && sufCount >= 3) return "Item cheio (6/6 mods)";
    return null;
  }
  return null;
}

export function CraftPanel({
  lastItem,
  autoLoadSignal = 0
}: {
  lastItem: CompanionCopiedItem | null;
  autoLoadSignal?: number;
}) {
  const [item, setItem] = useState<CraftItemState>(() => makeInitialItem("boots", 82));
  const [initialItem, setInitialItem] = useState<CraftItemState>(() => makeInitialItem("boots", 82));
  const [history, setHistory] = useState<CraftItemState[]>([]);
  const [selectedAction, setSelectedAction] = useState<CraftAction | null>(null);
  const [hoveredMat, setHoveredMat] = useState<MaterialDef | null>(null);
  const [omen, setOmen] = useState<CraftOmen>("none");
  const [keepOmen, setKeepOmen] = useState(false);
  const [repeatCount, setRepeatCount] = useState(1);
  const [logMsg, setLogMsg] = useState<string>("Selecione ou arraste uma orb/essência para cima do item (Ctrl+Z desfaz).");
  const [matQuery, setMatQuery] = useState("");
  const [poolQuery, setPoolQuery] = useState("");
  const [poolSide, setPoolSide] = useState<"all" | "prefix" | "suffix">("all");
  const [targetModId, setTargetModId] = useState<string>("move_speed");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [flashCard, setFlashCard] = useState(false);
  const [dropHover, setDropHover] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSelectedAction(null);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        setHistory((prev) => {
          if (!prev.length) return prev;
          const [last, ...rest] = prev;
          setItem(last);
          setLogMsg("Passo desfeito (Ctrl+Z).");
          playUiSound("click");
          return rest;
        });
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (autoLoadSignal > 0 && lastItem) {
      loadFromClipboard();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoLoadSignal]);

  const pool = useMemo(() => getModPoolForCategory(item.category, item.itemLevel), [item.category, item.itemLevel]);

  const filteredPool = useMemo(() => {
    const q = poolQuery.trim().toLowerCase();
    return pool.filter((m) => {
      if (poolSide !== "all" && m.affix !== poolSide) return false;
      if (!q) return true;
      return (
        m.labelPt.toLowerCase().includes(q) ||
        m.labelEn.toLowerCase().includes(q) ||
        m.template.toLowerCase().includes(q)
      );
    });
  }, [pool, poolQuery, poolSide]);

  const odds = useMemo(
    () =>
      calculateCraftOdds({
        category: item.category,
        itemLevel: item.itemLevel,
        targetModId,
        minTier: 2,
        currency: "exalted"
      }),
    [item.category, item.itemLevel, targetModId]
  );

  const filteredOrbs = useMemo(() => {
    const q = matQuery.trim().toLowerCase();
    return MATERIALS.filter(
      (m) => m.group === "orbs" && (!q || m.label.toLowerCase().includes(q) || m.short.toLowerCase().includes(q))
    );
  }, [matQuery]);

  const filteredAbyss = useMemo(() => {
    const q = matQuery.trim().toLowerCase();
    return MATERIALS.filter(
      (m) => m.group === "abyss" && (!q || m.label.toLowerCase().includes(q) || m.short.toLowerCase().includes(q) || "abyss desecrate osso".includes(q))
    );
  }, [matQuery]);

  const filteredEssences = useMemo(() => {
    const q = matQuery.trim().toLowerCase();
    return MATERIALS.filter(
      (m) => m.group === "essences" && (!q || m.label.toLowerCase().includes(q) || m.short.toLowerCase().includes(q))
    );
  }, [matQuery]);

  const filteredOmens = useMemo(() => {
    const q = matQuery.trim().toLowerCase();
    return OMENS.filter((o) => !q || o.label.toLowerCase().includes(q) || o.desc.toLowerCase().includes(q));
  }, [matQuery]);

  function doStep(action: CraftAction, times = 1) {
    let current = item;
    let lastMessage = "";
    const count = Math.max(1, Math.min(50, times));
    const prevSnapshot = item;

    for (let i = 0; i < count; i++) {
      const blocked = action !== "scour" ? getBlockedReason(action, current) : null;
      if (blocked) {
        if (i === 0) {
          setLogMsg(`Bloqueado: ${blocked}.`);
          playUiSound("error");
          return;
        }
        break;
      }
      const res = applyCraftStep(current, action, omen);
      current = res.next;
      lastMessage = res.message;
      if (
        !keepOmen &&
        omen !== "none" &&
        (action === "chaos" || action === "exalted" || action === "annulment" || action.startsWith("abyss_"))
      ) {
        setOmen("none");
      }
    }

    setHistory((h) => [prevSnapshot, ...h].slice(0, 25));
    setItem(current);
    setLogMsg(count > 1 ? `(${count}×) ${lastMessage}` : lastMessage);
    playUiSound(action === "scour" ? "toggleOff" : "craft");
    setFlashCard(true);
    window.setTimeout(() => setFlashCard(false), 180);
  }

  function undo() {
    if (!history.length) return;
    const [prev, ...rest] = history;
    setItem(prev);
    setHistory(rest);
    setLogMsg("Passo desfeito.");
    playUiSound("click");
  }

  function resetToInitial() {
    setHistory([]);
    setItem({
      ...initialItem,
      mods: initialItem.mods.map((m) => ({ ...m })),
      steps: [...initialItem.steps],
      spentExalted: 0
    });
    setOmen("none");
    setLogMsg("Item restaurado para o estado inicial (mods originais mantidos).");
    playUiSound("toggleOff");
  }

  function changeCategory(cat: CraftItemState["category"]) {
    const fresh = makeInitialItem(cat, item.itemLevel);
    setItem(fresh);
    setInitialItem(fresh);
    setHistory([]);
    setSelectedAction(null);
    const firstPool = getModPoolForCategory(cat, item.itemLevel)[0];
    if (firstPool) setTargetModId(firstPool.id);
    setLogMsg(`Base alterada para ${fresh.baseType}.`);
  }

  function loadFromClipboard() {
    if (!lastItem) return;
    const cls = (lastItem.itemClass || "").toLowerCase();
    const cat: CraftItemState["category"] = cls.includes("boot")
      ? "boots"
      : cls.includes("ring") || cls.includes("amulet") || cls.includes("belt")
        ? "jewellery"
        : cls.includes("bow") ||
            cls.includes("sword") ||
            cls.includes("staff") ||
            cls.includes("wand") ||
            cls.includes("mace") ||
            cls.includes("axe") ||
            cls.includes("quarterstaff") ||
            cls.includes("crossbow")
          ? "weapon"
          : "armour";

    const imported: CraftItemState = {
      name: lastItem.name || lastItem.base || "Item Importado",
      baseType: lastItem.base || lastItem.name || "Base",
      category: cat,
      itemLevel: lastItem.itemLevel ?? 82,
      rarity:
        lastItem.rarity === "Magic" ? "Magic" : lastItem.rarity === "Normal" ? "Normal" : "Rare",
      corrupted: lastItem.corrupted,
      mods: lastItem.modDetails.slice(0, 6).map((m, idx) => ({
        modId: `imported_${idx}`,
        affix: m.kind === "suffix" ? "suffix" : "prefix",
        tier: m.tier ?? 3,
        value: 0,
        text: m.text,
        labelPt: m.name ?? m.kind,
        origin: m.origin === "desecrated" ? "desecrated" : m.origin === "essence" ? "essence" : "normal"
      })),
      spentExalted: 0,
      steps: [`Importado do clipboard (${lastItem.name || lastItem.base})`]
    };
    setHistory([]);
    setItem(imported);
    setInitialItem({
      ...imported,
      mods: imported.mods.map((m) => ({ ...m })),
      steps: [...imported.steps]
    });
    setLogMsg("Item importado do Ctrl+Alt+C para a bancada!");
    playUiSound("success");
  }

  async function copyItemSummary() {
    const lines = [
      `${item.name} (${item.rarity} · iLvl ${item.itemLevel})`,
      ...item.mods.map((m) => `[${m.affix === "prefix" ? "P" : "S"} T${m.tier}] ${m.text}`)
    ];
    await window.luminarch.copyText(lines.join("\n"));
    setLogMsg("Resumo do item copiado para a área de transferência!");
    playUiSound("success");
  }

  const prefixes = item.mods.filter((m) => m.affix === "prefix");
  const suffixes = item.mods.filter((m) => m.affix === "suffix");
  const maxPerSide = item.rarity === "Magic" ? 1 : item.rarity === "Rare" ? 3 : 0;
  const freePrefixes = Math.max(0, maxPerSide - prefixes.length);
  const freeSuffixes = Math.max(0, maxPerSide - suffixes.length);
  const rolledModIds = new Set(item.mods.map((m) => m.modId));
  const selectedMatDef = MATERIALS.find((m) => m.id === selectedAction) ?? null;
  const activeInspectMat = hoveredMat ?? selectedMatDef;

  const rarityClass =
    item.rarity === "Rare" ? "r-rare" : item.rarity === "Magic" ? "r-magic" : "r-normal";

  return (
    <div
      className="craft-bench"
      onContextMenu={(e) => {
        if (selectedAction) {
          e.preventDefault();
          setSelectedAction(null);
        }
      }}
    >
      {/* ==================== COLUNA 1: MATERIAIS ==================== */}
      <TuffShell className="craft-col craft-col-mats">
        <TuffShellHeader
          icon={
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
            </svg>
          }
          title="Materiais"
          subtitle="Orbs, Abyss, Essências & Omens"
          aside={
            selectedMatDef ? (
              <button
                type="button"
                className="btn"
                style={{ padding: "3px 8px", fontSize: 11 }}
                onClick={() => setSelectedAction(null)}
              >
                <span>Soltar</span>
                <KeyCombo keys="Esc" size="xs" />
              </button>
            ) : undefined
          }
        />
        <TuffPanel className="tuff-panel-col">

        <div className="tuff-search-field" style={{ marginBottom: 10 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text"
            placeholder="Buscar orb, essência ou omen..."
            value={matQuery}
            onChange={(e) => setMatQuery(e.target.value)}
          />
          {matQuery && (
            <button type="button" className="tuff-search-clear" aria-label="Limpar busca" onClick={() => setMatQuery("")}>
              ×
            </button>
          )}
        </div>

        <div className="craft-mats-scroll">
          {/* Orbs */}
          {filteredOrbs.length > 0 && (
            <div className="craft-sec">
              <button
                type="button"
                className={`craft-sec-head ${!collapsed.orbs ? "open" : ""}`}
                onClick={() => setCollapsed((c) => ({ ...c, orbs: !c.orbs }))}
              >
                <span className="craft-sec-title">
                  <svg className="craft-sec-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                  <span>Orbs Básicas</span>
                </span>
                <span className="craft-sec-count mono">{filteredOrbs.length}</span>
              </button>
              {!collapsed.orbs && (
                <div className="craft-mat-grid">
                  {filteredOrbs.map((mat) => {
                    const blocked = getBlockedReason(mat.id, item);
                    const isSel = selectedAction === mat.id;
                    return (
                      <button
                        key={mat.id}
                        type="button"
                        draggable={!blocked}
                        onDragStart={(e) => {
                          if (blocked) {
                            e.preventDefault();
                            return;
                          }
                          e.dataTransfer.setData("text/luminarch-craft-action", mat.id);
                          e.dataTransfer.effectAllowed = "copy";
                          setSelectedAction(mat.id);
                        }}
                        className={`craft-mat-tile ${isSel ? "active" : ""} ${blocked ? "dim" : ""}`}
                        title={`${mat.label} (~${CRAFT_ACTION_COST_EX[mat.id]} ex)${blocked ? ` · ${blocked}` : " · Arraste para o item ou clique"}`}
                        onMouseEnter={() => setHoveredMat(mat)}
                        onMouseLeave={() => setHoveredMat(null)}
                        onClick={() => {
                          if (blocked) {
                            setLogMsg(`Bloqueado: ${blocked}.`);
                            playUiSound("error");
                            return;
                          }
                          setSelectedAction((prev) => (prev === mat.id ? null : mat.id));
                          playUiSound("click");
                        }}
                        onDoubleClick={() => doStep(mat.id, 1)}
                      >
                        <CurrencyIcon currency={mat.iconKey} size={24} />
                        <span className="craft-mat-name">{mat.short}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Abyss / Desecrate Bones */}
          {filteredAbyss.length > 0 && (
            <div className="craft-sec">
              <button
                type="button"
                className={`craft-sec-head ${!collapsed.abyss ? "open" : ""}`}
                onClick={() => setCollapsed((c) => ({ ...c, abyss: !c.abyss }))}
              >
                <span className="craft-sec-title">
                  <svg className="craft-sec-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                  <span>Abyss / Desecrate</span>
                </span>
                <span className="craft-sec-count mono">{filteredAbyss.length}</span>
              </button>
              {!collapsed.abyss && (
                <div className="craft-mat-grid">
                  {filteredAbyss.map((mat) => {
                    const blocked = getBlockedReason(mat.id, item);
                    const isSel = selectedAction === mat.id;
                    return (
                      <button
                        key={mat.id}
                        type="button"
                        draggable={!blocked}
                        onDragStart={(e) => {
                          if (blocked) {
                            e.preventDefault();
                            return;
                          }
                          e.dataTransfer.setData("text/luminarch-craft-action", mat.id);
                          e.dataTransfer.effectAllowed = "copy";
                          setSelectedAction(mat.id);
                        }}
                        className={`craft-mat-tile craft-abyss-tile ${isSel ? "active" : ""} ${blocked ? "dim" : ""}`}
                        title={`${mat.label} (~${CRAFT_ACTION_COST_EX[mat.id]} ex)${blocked ? ` · ${blocked}` : " · Arraste para o item ou clique"}`}
                        onMouseEnter={() => setHoveredMat(mat)}
                        onMouseLeave={() => setHoveredMat(null)}
                        onClick={() => {
                          if (blocked) {
                            setLogMsg(`Bloqueado: ${blocked}.`);
                            playUiSound("error");
                            return;
                          }
                          setSelectedAction((prev) => (prev === mat.id ? null : mat.id));
                          playUiSound("click");
                        }}
                        onDoubleClick={() => doStep(mat.id, 1)}
                      >
                        <CurrencyIcon currency={mat.iconKey} size={24} />
                        <span className="craft-mat-name">{mat.short}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Essences */}
          {filteredEssences.length > 0 && (
            <div className="craft-sec">
              <button
                type="button"
                className={`craft-sec-head ${!collapsed.essences ? "open" : ""}`}
                onClick={() => setCollapsed((c) => ({ ...c, essences: !c.essences }))}
              >
                <span className="craft-sec-title">
                  <svg className="craft-sec-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                  <span>Essências</span>
                </span>
                <span className="craft-sec-count mono">{filteredEssences.length}</span>
              </button>
              {!collapsed.essences && (
                <div className="craft-mat-grid">
                  {filteredEssences.map((mat) => {
                    const blocked = getBlockedReason(mat.id, item);
                    const isSel = selectedAction === mat.id;
                    return (
                      <button
                        key={mat.id}
                        type="button"
                        draggable={!blocked}
                        onDragStart={(e) => {
                          if (blocked) {
                            e.preventDefault();
                            return;
                          }
                          e.dataTransfer.setData("text/luminarch-craft-action", mat.id);
                          e.dataTransfer.effectAllowed = "copy";
                          setSelectedAction(mat.id);
                        }}
                        className={`craft-mat-tile ${isSel ? "active" : ""} ${blocked ? "dim" : ""}`}
                        title={`${mat.label} (~${CRAFT_ACTION_COST_EX[mat.id]} ex)${blocked ? ` · ${blocked}` : " · Arraste para o item ou clique"}`}
                        onMouseEnter={() => setHoveredMat(mat)}
                        onMouseLeave={() => setHoveredMat(null)}
                        onClick={() => {
                          if (blocked) {
                            setLogMsg(`Bloqueado: ${blocked}.`);
                            playUiSound("error");
                            return;
                          }
                          setSelectedAction((prev) => (prev === mat.id ? null : mat.id));
                          playUiSound("click");
                        }}
                        onDoubleClick={() => doStep(mat.id, 1)}
                      >
                        <CurrencyIcon currency={mat.iconKey} size={24} />
                        <span className="craft-mat-name">{mat.short}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Omens */}
          {filteredOmens.length > 0 && (
            <div className="craft-sec">
              <div className="craft-sec-head-row">
                <button
                  type="button"
                  className={`craft-sec-head ${!collapsed.omens ? "open" : ""}`}
                  onClick={() => setCollapsed((c) => ({ ...c, omens: !c.omens }))}
                >
                  <span className="craft-sec-title">
                    <svg className="craft-sec-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                    <span>Presságios (Omens)</span>
                  </span>
                </button>
                <label className="craft-keep-omen" title="Manter Omen ativo após aplicar">
                  <input
                    type="checkbox"
                    checked={keepOmen}
                    onChange={(e) => setKeepOmen(e.target.checked)}
                  />
                  Manter
                </label>
              </div>
              {!collapsed.omens && (
                <div className="craft-omen-list">
                  {filteredOmens.map((o) => {
                    const active = omen === o.id;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        className={`craft-omen-btn ${active ? "active" : ""}`}
                        onClick={() => {
                          setOmen((prev) => (prev === o.id ? "none" : o.id));
                          playUiSound("click");
                        }}
                      >
                        <CurrencyIcon currency={o.iconKey} size={22} />
                        <div style={{ textAlign: "left", minWidth: 0 }}>
                          <div className="craft-omen-title">{o.label}</div>
                          <div className="muted craft-omen-desc">{o.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Material Tooltip Box */}
        <div className="craft-mat-tip">
          {activeInspectMat ? (
            <>
              <div className="row space-between">
                <strong style={{ fontSize: 12 }}>{activeInspectMat.label}</strong>
                <span className="mono muted" style={{ fontSize: 11 }}>
                  <CurrencyAmount amount={CRAFT_ACTION_COST_EX[activeInspectMat.id]} currency="exalted" size={12} />
                </span>
              </div>
              <div className="muted" style={{ fontSize: 11, marginTop: 3, lineHeight: 1.35 }}>
                {activeInspectMat.desc}
              </div>
              <div className="muted" style={{ fontSize: 10.5, marginTop: 4, opacity: 0.75 }}>
                Clique no item ao lado para aplicar · Duplo clique aplica direto
              </div>
            </>
          ) : (
            <div className="muted" style={{ fontSize: 11.5 }}>
              Passe o mouse ou clique em um material para ver detalhes e aplicar no item.
            </div>
          )}
        </div>
        </TuffPanel>
      </TuffShell>

      {/* ==================== COLUNA 2: BANCADA & ITEM ==================== */}
      <TuffShell className="craft-col craft-col-item">
        <TuffShellHeader
          icon={
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
            </svg>
          }
          title="Item na Bancada"
          subtitle="Arraste ou clique no material para aplicar"
          aside={
            <span className="badge warn">
              <CurrencyAmount prefix="Gasto: ~" amount={item.spentExalted} currency="exalted" size={13} />
            </span>
          }
        />
        <TuffPanel className="tuff-panel-col">

        {/* Setup bar */}
        <div className="craft-setup-bar">
          <select
            className="select craft-cat-select"
            style={{ flex: 1 }}
            value={item.category}
            onChange={(e) => changeCategory(e.target.value as CraftItemState["category"])}
          >
            <option value="boots">Botas</option>
            <option value="weapon">Arma</option>
            <option value="armour">Armadura / Elmo / Luvas</option>
            <option value="jewellery">Anel / Amuleto / Cinto</option>
          </select>
          <label className="tuff-inline-number">
            <span className="tuff-inline-label">iLvl</span>
            <input
              type="number"
              min={1}
              max={100}
              value={item.itemLevel}
              onChange={(e) =>
                setItem({ ...item, itemLevel: Math.max(1, Math.min(100, Number(e.target.value) || 82)) })
              }
            />
          </label>
          {lastItem && (
            <button type="button" className="btn" onClick={loadFromClipboard} title="Importar último item Ctrl+Alt+C">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
                <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
              </svg>
              <span>Importar</span>
              <KeyCombo keys="Ctrl+Alt+C" size="xs" />
            </button>
          )}
        </div>

        {/* PoE2 Item Card */}
        <div
          className={`craft-item-card ${rarityClass} ${item.corrupted ? "is-corrupted" : ""} ${selectedMatDef ? "is-target" : ""} ${dropHover ? "is-drop-hover" : ""} ${flashCard ? "is-flash" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => {
            if (selectedAction) doStep(selectedAction, repeatCount);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
            if (!dropHover) setDropHover(true);
          }}
          onDragLeave={() => setDropHover(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDropHover(false);
            const dropped = e.dataTransfer.getData("text/luminarch-craft-action") as CraftAction;
            if (dropped) {
              doStep(dropped, repeatCount);
            } else if (selectedAction) {
              doStep(selectedAction, repeatCount);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && selectedAction) doStep(selectedAction, repeatCount);
          }}
        >
          <div className="craft-item-head">
            <div className="craft-item-name">{item.name}</div>
            <div className="craft-item-meta">
              {item.rarity} · iLvl {item.itemLevel}
              {item.corrupted && <span className="craft-corrupted-tag"> · CORROMPIDO</span>}
            </div>
          </div>

          {(() => {
            const artUrl = resolveItemIconUrl({ name: item.name, base: item.baseType, rarity: item.rarity });
            return artUrl ? (
              <div className="craft-item-art">
                <img src={artUrl} alt={item.baseType} draggable={false} />
              </div>
            ) : null;
          })()}

          {(selectedMatDef || dropHover) && (
            <div className="craft-apply-banner">
              {selectedMatDef && <CurrencyIcon currency={selectedMatDef.iconKey} size={15} />}
              <span>
                {dropHover ? "Solte aqui para aplicar" : "Clique ou solte para aplicar"}{" "}
                <strong>{selectedMatDef?.short ?? "Material"}</strong>
                {repeatCount > 1 ? ` (${repeatCount}×)` : ""}
              </span>
            </div>
          )}

          <div className="craft-item-body">
            {/* PREFIXES */}
            <div className="craft-affix-head">
              <span>Prefixos</span>
              <span className="craft-diamonds" title={`${prefixes.length} de ${maxPerSide || 3} prefixos`}>
                {[0, 1, 2].map((i) => (
                  <i
                    key={i}
                    className={
                      i < prefixes.length ? "full" : i >= maxPerSide && item.rarity !== "Normal" ? "lock" : ""
                    }
                  />
                ))}
              </span>
            </div>
            <div className="craft-affix-list">
              {prefixes.map((m, idx) => (
                <div
                  key={`${m.modId}-${idx}`}
                  className={`craft-mod-row ${m.origin === "desecrated" ? "is-abyss" : ""}`}
                >
                  <span className="craft-mod-txt">{m.text}</span>
                  <span className="row" style={{ gap: 4, flexShrink: 0 }}>
                    {m.origin === "desecrated" && <span className="craft-origin-abyss">ABYSS</span>}
                    <span className="craft-mod-tier mono">T{m.tier}</span>
                  </span>
                </div>
              ))}
              {Array.from({ length: item.rarity === "Normal" ? 1 : freePrefixes }).map((_, i) => (
                <div key={`fp-${i}`} className="craft-mod-free">
                  {item.rarity === "Normal" ? "Item Normal — aplique Transmutation ou Essence" : "Prefixo livre"}
                </div>
              ))}
            </div>

            <div className="craft-item-sep" />

            {/* SUFFIXES */}
            <div className="craft-affix-head">
              <span>Sufixos</span>
              <span className="craft-diamonds" title={`${suffixes.length} de ${maxPerSide || 3} sufixos`}>
                {[0, 1, 2].map((i) => (
                  <i
                    key={i}
                    className={
                      i < suffixes.length ? "full" : i >= maxPerSide && item.rarity !== "Normal" ? "lock" : ""
                    }
                  />
                ))}
              </span>
            </div>
            <div className="craft-affix-list">
              {suffixes.map((m, idx) => (
                <div
                  key={`${m.modId}-${idx}`}
                  className={`craft-mod-row ${m.origin === "desecrated" ? "is-abyss" : ""}`}
                >
                  <span className="craft-mod-txt">{m.text}</span>
                  <span className="row" style={{ gap: 4, flexShrink: 0 }}>
                    {m.origin === "desecrated" && <span className="craft-origin-abyss">ABYSS</span>}
                    <span className="craft-mod-tier mono">T{m.tier}</span>
                  </span>
                </div>
              ))}
              {Array.from({ length: item.rarity === "Normal" ? 0 : freeSuffixes }).map((_, i) => (
                <div key={`fs-${i}`} className="craft-mod-free">
                  Sufixo livre
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Status / Feedback Strip */}
        <div className="craft-log-strip">{logMsg}</div>

        {/* Repeat & Quick Actions */}
        <div className="craft-actions-bar">
          <label className="tuff-inline-number tuff-inline-number-sm">
            <span className="tuff-inline-label">Repetir</span>
            <input
              type="number"
              min={1}
              max={50}
              value={repeatCount}
              onChange={(e) => setRepeatCount(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
            />
            <span className="tuff-inline-label">×</span>
          </label>
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="btn" disabled={!history.length} onClick={undo} title="Atalho: Ctrl+Z">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 7v6h6" />
                <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
              </svg>
              <span>Desfazer</span>
              <KeyCombo keys="Ctrl+Z" size="xs" />
            </button>
            <button type="button" className="btn" onClick={() => void copyItemSummary()}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              <span>Copiar</span>
            </button>
            <button type="button" className="btn danger" onClick={resetToInitial} title="Restaura os mods iniciais da base ou do item importado">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="1 4 1 10 7 10" />
                <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
              </svg>
              <span>Resetar</span>
            </button>
          </div>
        </div>

        {/* Recent History */}
        <div className="craft-history">
          <div className="status-label" style={{ marginBottom: 4 }}>
            Histórico ({item.steps.length})
          </div>
          <div className="craft-history-scroll">
            {[...item.steps].reverse().slice(0, 8).map((s, idx) => (
              <div key={idx} className="craft-history-row muted">
                <span className="mono" style={{ opacity: 0.55 }}>
                  #{item.steps.length - idx}
                </span>{" "}
                {s}
              </div>
            ))}
          </div>
        </div>
        </TuffPanel>
      </TuffShell>

      {/* ==================== COLUNA 3: POOL DE MODS & ODDS ==================== */}
      <TuffShell className="craft-col craft-col-pool">
        <TuffShellHeader
          icon={
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <line x1="8" y1="6" x2="21" y2="6" />
              <line x1="8" y1="12" x2="21" y2="12" />
              <line x1="8" y1="18" x2="21" y2="18" />
              <line x1="3" y1="6" x2="3.01" y2="6" />
              <line x1="3" y1="12" x2="3.01" y2="12" />
              <line x1="3" y1="18" x2="3.01" y2="18" />
            </svg>
          }
          title="Pool de Mods"
          subtitle="Pesos, tiers e chances reais"
          aside={
            <span className="badge mono">{filteredPool.length} mods</span>
          }
        />
        <TuffPanel className="tuff-panel-col">

        <div className="tuff-search-field" style={{ marginBottom: 8 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text"
            placeholder="Filtrar prefixos ou sufixos..."
            value={poolQuery}
            onChange={(e) => setPoolQuery(e.target.value)}
          />
          {poolQuery && (
            <button type="button" className="tuff-search-clear" aria-label="Limpar filtro" onClick={() => setPoolQuery("")}>
              ×
            </button>
          )}
        </div>

        <div className="craft-pool-seg">
          <button
            type="button"
            className={poolSide === "all" ? "active" : ""}
            onClick={() => setPoolSide("all")}
          >
            Todos
          </button>
          <button
            type="button"
            className={poolSide === "prefix" ? "active" : ""}
            onClick={() => setPoolSide("prefix")}
          >
            Prefixos
          </button>
          <button
            type="button"
            className={poolSide === "suffix" ? "active" : ""}
            onClick={() => setPoolSide("suffix")}
          >
            Sufixos
          </button>
        </div>

        <div className="craft-pool-scroll">
          {filteredPool.map((m) => {
            const isTarget = m.id === targetModId;
            const isRolled = rolledModIds.has(m.id);
            const eligibleTiers = m.tiers.filter((t) => t.minIlvl <= item.itemLevel);
            const bestTier = eligibleTiers[0];
            const totalWeight = eligibleTiers.reduce((acc, t) => acc + t.weight, 0);
            return (
              <button
                key={m.id}
                type="button"
                className={`craft-pool-row ${isTarget ? "target" : ""} ${isRolled ? "rolled" : ""}`}
                onClick={() => {
                  setTargetModId(m.id);
                  playUiSound("click");
                }}
              >
                <div className="row space-between" style={{ width: "100%", gap: 6 }}>
                  <span className="craft-pool-name">{m.labelPt}</span>
                  <span className="row" style={{ gap: 4, flexShrink: 0 }}>
                    <span className={`craft-side-pill ${m.affix}`}>
                      {m.affix === "prefix" ? "P" : "S"}
                    </span>
                    {bestTier && <span className="mono muted" style={{ fontSize: 10.5 }}>T{bestTier.tier}</span>}
                  </span>
                </div>
                <div className="row space-between" style={{ width: "100%", marginTop: 2 }}>
                  <span className="muted craft-pool-tpl">{m.template}</span>
                  <span className="mono muted" style={{ fontSize: 10, opacity: 0.7 }}>
                    w:{totalWeight}
                  </span>
                </div>
              </button>
            );
          })}
          {filteredPool.length === 0 && (
            <div className="muted" style={{ padding: 14, fontSize: 12 }}>
              Nenhum mod compatível com o filtro.
            </div>
          )}
        </div>

        {/* Odds Summary Card for Selected Target Mod */}
        {odds.found && (
          <div className="craft-odds-box">
            <div className="status-label" style={{ marginBottom: 4 }}>
              Probabilidade (Exalted · T1–T2)
            </div>
            <div className="craft-odds-grid">
              <div>
                <div className="muted" style={{ fontSize: 10.5 }}>
                  Chance
                </div>
                <div className="mono" style={{ fontWeight: 700, color: "#ffffff" }}>
                  {odds.probabilityPerTry.toFixed(2)}%
                </div>
              </div>
              <div>
                <div className="muted" style={{ fontSize: 10.5 }}>
                  Tentativas
                </div>
                <div className="mono" style={{ fontWeight: 700 }}>
                  {odds.avgAttempts != null ? `~${odds.avgAttempts}×` : "—"}
                </div>
              </div>
              <div>
                <div className="muted" style={{ fontSize: 10.5 }}>
                  Custo médio
                </div>
                <div className="mono" style={{ fontWeight: 700 }}>
                  {odds.estimatedCostExalted != null ? (
                    <CurrencyAmount prefix="~" amount={odds.estimatedCostExalted} currency="exalted" size={12} />
                  ) : (
                    "—"
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
        </TuffPanel>
      </TuffShell>
    </div>
  );
}
