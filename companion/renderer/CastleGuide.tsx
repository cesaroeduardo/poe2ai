import React, { useState } from "react";
import { TuffPanel, TuffShell, TuffShellHeader } from "./Surface";

const guide = {
  pt: {
    title: "Da fortaleza ao primeiro cerco",
    intro: "Um roteiro para avançar na campanha da liga sem ficar sem tropas ou Supplies.",
    steps: [
      ["Desbloqueie o Last Bastion", "No endgame, fale com Varric no Ziggurat Refuge e siga The Sovereign of Silas. Tome a fortaleza a leste do Ziggurat, escolha a facção e complete Besieged Village."],
      ["Mantenha uma reserva", "Colete Supplies nos mapas. No patch 1.0.0c, derrotar o chefe e achar checkpoints ajuda a revelar Supplies restantes. Reserve ouro e Supplies para repor tropas antes de gastar tudo em upgrades."],
      ["Prepare o cerco", "Antes de sair, confira o poder exigido, as Supplies e se o encontro pede uma arma de cerco. Como ponto de partida, ponha unidades resistentes na frente e tropas à distância atrás; ajuste conforme os atributos e resistências inimigos."],
      ["Avance na missão e use as recompensas", "Siga a missão pessoal antes da disputa territorial. Castelos conquistados podem dar bônus de raridade e acesso a mapas especiais. Quando liberados, comandantes com tropas e Waystones podem limpar mapas."],
      ["Use o mapa para escolher o próximo alvo", "Compare os castelos vizinhos pela facção, força relativa e comandantes. O mapa mostra o estado público da liga, não seu alcance nem sua elegibilidade. Confirme requisitos e defesas no jogo."]
    ],
    route: "Ver rota da missão principal",
    routeBody: "Após Besieged Village, enfrente os lordes de Rathmire, Lazarin e Morukoa. Use os Signets para enfrentar os Bloodbound Guardians em Sanguar Sanctuary e avance até Sevira.",
    sources: ["Notas da 1.0", "Patch 1.0.0c", "Texto da missão"]
  },
  en: {
    title: "From stronghold to first siege",
    intro: "A route through the league mechanic without running out of troops or Supplies.",
    steps: [
      ["Unlock the Last Bastion", "In the endgame, talk to Varric in Ziggurat Refuge and follow The Sovereign of Silas. Claim the stronghold east of the Ziggurat, choose a faction, and complete Besieged Village."],
      ["Keep a reserve", "Collect Supplies in maps. In patch 1.0.0c, killing the boss and finding checkpoints helps reveal remaining Supplies. Keep some gold and Supplies to replace troops before spending everything on upgrades."],
      ["Prepare for a siege", "Check the required power, Supplies, and whether the encounter calls for a siege weapon. Try tough units at the front and ranged troops behind them, then adjust to enemy stats and resistances."],
      ["Advance the quest and use its rewards", "Follow your personal quest before territorial battles. Captured castles can offer rarity bonuses and access to special maps. Once unlocked, commanders can run maps using troops and Waystones."],
      ["Read the map before picking your next target", "Compare nearby castles by faction, relative strength, and commanders. The map shows the public league state, not your reach or eligibility. Confirm requirements and defenses in-game."]
    ],
    route: "Show the main quest route",
    routeBody: "After Besieged Village, defeat the lords of Rathmire, Lazarin and Morukoa. Use their Signets to face the Bloodbound Guardians in Sanguar Sanctuary and continue to Sevira.",
    sources: ["1.0 patch notes", "1.0.0c patch notes", "Quest text"]
  }
} as const;

const sources = [
  "https://pathofexile2.com/en/community/post/683",
  "https://pathofexile2.com/en/community/post/12865",
  "https://poe2db.tw/us/The_Sovereign_of_Silas"
];

export function CastleGuide() {
  const [language, setLanguage] = useState<keyof typeof guide>("pt");
  const copy = guide[language];
  return <TuffShell className="castle-guide">
    <TuffShellHeader title={copy.title} subtitle={copy.intro} aside={
      <div className="castle-segments" aria-label="Idioma do guia / Guide language">
        <button className="btn" type="button" aria-pressed={language === "pt"} onClick={() => setLanguage("pt")}>PT</button>
        <button className="btn" type="button" aria-pressed={language === "en"} onClick={() => setLanguage("en")}>EN</button>
      </div>
    } />
    <TuffPanel>
      <div lang={language === "pt" ? "pt-BR" : "en"}>
        <ol className="castle-steps">
          {copy.steps.map(([title, description], index) => <li key={title} className="tuff-inset">
            <span className="castle-step-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            <div><h3>{title}</h3><p>{description}</p></div>
          </li>)}
        </ol>
        <details className="castle-route tuff-inset">
          <summary>{copy.route}</summary>
          <p>{copy.routeBody}</p>
        </details>
        <footer className="castle-guide-sources">
          {sources.map((url, index) => <button key={url} className="btn" type="button"
            onClick={() => void window.luminarch.openExternalUrl(url)}>{copy.sources[index]}</button>)}
        </footer>
      </div>
    </TuffPanel>
  </TuffShell>;
}
