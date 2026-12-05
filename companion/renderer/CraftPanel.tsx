import React, { useMemo, useState } from "react";
import {
  applyCraftStep,
  calculateCraftOdds,
  getModPoolForCategory,
  type CraftAction,
  type CraftItemState,
  type CraftOmen
} from "../shared/craft-sim";
import type { CompanionCopiedItem } from "../shared/types";
import { CurrencyAmount, CurrencyIcon } from "./CurrencyIcon";
import { playUiSound } from "./ui-sounds";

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

export function CraftPanel({ lastItem }: { lastItem: CompanionCopiedItem | null }) {
  const [item, setItem] = useState<CraftItemState>(() => makeInitialItem("boots", 82));
  const [history, setHistory] = useState<CraftItemState[]>([]);
  const [omen, setOmen] = useState<CraftOmen>("none");
  const [logMsg, setLogMsg] = useState<string>("Escolha uma currency, essence ou omen para simular.");
  const [targetModId, setTargetModId] = useState<string>("move_speed");

  const pool = useMemo(() => getModPoolForCategory(item.category, item.itemLevel), [item.category, item.itemLevel]);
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

  function doStep(action: CraftAction) {
    setHistory((h) => [item, ...h].slice(0, 20));
    const { next, message } = applyCraftStep(item, action, omen);
    setItem(next);
    setLogMsg(message);
    playUiSound(action === "scour" ? "toggleOff" : "craft");
    if (omen !== "none" && (action === "chaos" || action === "exalted")) {
      setOmen("none");
    }
  }

  function undo() {
    if (!history.length) return;
    const [prev, ...rest] = history;
    setItem(prev);
    setHistory(rest);
    setLogMsg("Passo desfeito.");
  }

  function changeCategory(cat: CraftItemState["category"]) {
    const fresh = makeInitialItem(cat, item.itemLevel);
    setItem(fresh);
    setHistory([]);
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
        : cls.includes("bow") || cls.includes("sword") || cls.includes("staff") || cls.includes("wand") || cls.includes("mace") || cls.includes("axe") || cls.includes("quarterstaff") || cls.includes("crossbow")
          ? "weapon"
          : "armour";

    setHistory([item]);
    setItem({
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
        labelPt: m.name ?? m.kind
      })),
      spentExalted: 0,
      steps: [`Importado do clipboard (${lastItem.name || lastItem.base})`]
    });
    setLogMsg("Item importado do Ctrl+Alt+C para o simulador!");
  }

  const prefixes = item.mods.filter((m) => m.affix === "prefix");
  const suffixes = item.mods.filter((m) => m.affix === "suffix");

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Simulador de Craft (PoE2)</h2>
          <div className="row" style={{ gap: 6 }}>
            <span className="badge warn">
              <CurrencyAmount prefix="Gasto: ~" amount={item.spentExalted} currency="exalted" size={14} />
            </span>
            {lastItem && (
              <button type="button" className="btn" onClick={loadFromClipboard}>
                Importar Ctrl+Alt+C
              </button>
            )}
          </div>
        </div>

        <div className="row" style={{ marginBottom: 10 }}>
          <select
            className="select"
            value={item.category}
            onChange={(e) => changeCategory(e.target.value as CraftItemState["category"])}
          >
            <option value="boots">Botas</option>
            <option value="weapon">Arma</option>
            <option value="armour">Armadura / Elmo / Luvas</option>
            <option value="jewellery">Anel / Amuleto / Cinto</option>
          </select>
          <label className="muted" style={{ fontSize: 12 }}>
            iLvl:
          </label>
          <input
            className="input mono"
            type="number"
            min={1}
            max={100}
            style={{ width: 72 }}
            value={item.itemLevel}
            onChange={(e) => setItem({ ...item, itemLevel: Math.max(1, Math.min(100, Number(e.target.value) || 82)) })}
          />
          <button type="button" className="btn" disabled={!history.length} onClick={undo}>
            Desfazer
          </button>
          <button type="button" className="btn danger" onClick={() => doStep("scour")}>
            Resetar
          </button>
        </div>

        {/* Item Card */}
        <div className="pd-inspector" style={{ marginTop: 0 }}>
          <div className="row space-between">
            <div>
              <strong
                className={
                  item.rarity === "Rare" ? "rarity-rare" : item.rarity === "Magic" ? "rarity-magic" : "rarity-normal"
                }
              >
                {item.name}
              </strong>
              <div className="muted" style={{ fontSize: 11.5 }}>
                {item.rarity} · iLvl {item.itemLevel} · {prefixes.length}/3 Prefixos · {suffixes.length}/3 Sufixos
                {item.corrupted ? " · CORRUPTED" : ""}
              </div>
            </div>
          </div>

          {item.mods.length > 0 ? (
            <ul className="mod-list" style={{ marginTop: 8 }}>
              {item.mods.map((m, i) => (
                <li className="mod-item" key={`${m.modId}-${i}`}>
                  <span>{m.text}</span>
                  <span className="mod-meta">
                    {m.affix === "prefix" ? "P" : "S"} · T{m.tier}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted" style={{ margin: "8px 0 0", fontSize: 12 }}>
              Item Normal (sem mods). Use Transmutation ou uma Essence para começar.
            </p>
          )}
        </div>

        <p className="muted" style={{ margin: "8px 0", fontSize: 12 }}>
          {logMsg}
        </p>

        {/* Omen selector */}
        <div className="row" style={{ marginBottom: 8 }}>
          <span className="status-label">Omen ativo:</span>
          <select className="select" value={omen} onChange={(e) => setOmen(e.target.value as CraftOmen)}>
            <option value="none">Nenhum Omen</option>
            <option value="whittling">Omen of Whittling (Chaos remove menor tier)</option>
            <option value="sinistral_exalt">Omen of Sinistral Exaltation (força Prefixo)</option>
            <option value="dextral_exalt">Omen of Dextral Exaltation (força Sufixo)</option>
          </select>
        </div>

        {/* Currencies */}
        <div className="row" style={{ gap: 6, marginBottom: 8 }}>
          <button type="button" className="btn" onClick={() => doStep("transmutation")}>
            <CurrencyIcon currency="transmutation" size={16} /> Transmutation
          </button>
          <button type="button" className="btn" onClick={() => doStep("augmentation")}>
            <CurrencyIcon currency="augmentation" size={16} /> Augmentation
          </button>
          <button type="button" className="btn" onClick={() => doStep("regal")}>
            <CurrencyIcon currency="regal" size={16} /> Regal
          </button>
          <button type="button" className="btn primary" onClick={() => doStep("exalted")}>
            <CurrencyIcon currency="exalted" size={16} /> Exalted
          </button>
          <button type="button" className="btn primary" onClick={() => doStep("chaos")}>
            <CurrencyIcon currency="chaos" size={16} /> Chaos
          </button>
          <button type="button" className="btn" onClick={() => doStep("annulment")}>
            <CurrencyIcon currency="annulment" size={16} /> Annul
          </button>
          <button type="button" className="btn danger" onClick={() => doStep("vaal")}>
            <CurrencyIcon currency="vaal" size={16} /> Vaal
          </button>
        </div>

        {/* Essences */}
        <div className="row" style={{ gap: 6 }}>
          <button type="button" className="btn" onClick={() => doStep("essence_life")}>
            Ess. Vida
          </button>
          <button type="button" className="btn" onClick={() => doStep("essence_fire")}>
            Ess. Fogo
          </button>
          <button type="button" className="btn" onClick={() => doStep("essence_cold")}>
            Ess. Gelo
          </button>
          <button type="button" className="btn" onClick={() => doStep("essence_lightning")}>
            Ess. Raio
          </button>
          <button type="button" className="btn" onClick={() => doStep("essence_phys")}>
            Ess. Físico
          </button>
          <button type="button" className="btn" onClick={() => doStep("essence_speed")}>
            Ess. Velocidade
          </button>
        </div>
      </section>

      {/* Calculadora de Odds (Craft of Exile) */}
      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Probabilidade de Acerto (T1-T2)</h2>
          <select className="select" value={targetModId} onChange={(e) => setTargetModId(e.target.value)}>
            {pool.map((m) => (
              <option key={m.id} value={m.id}>
                {m.labelPt} ({m.affix === "prefix" ? "Prefixo" : "Sufixo"})
              </option>
            ))}
          </select>
        </div>
        {odds.found ? (
          <div className="status-grid">
            <div className="status-row">
              <div className="status-label">Chance por Exalted</div>
              <div className="status-value mono">{odds.probabilityPerTry}%</div>
            </div>
            <div className="status-row">
              <div className="status-label">Média de tentativas</div>
              <div className="status-value mono">
                ~{odds.avgAttempts ?? "?"}{" "}
                {odds.estimatedCostExalted != null ? (
                  <>
                    (<CurrencyAmount amount={odds.estimatedCostExalted} currency="exalted" size={14} />)
                  </>
                ) : null}
              </div>
            </div>
          </div>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            {odds.note}
          </p>
        )}
      </section>
    </div>
  );
}
