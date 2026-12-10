import { describe, expect, it } from "vitest";
import {
  aggregatePassiveStats,
  allocatePassiveRoute,
  deallocatePassiveNode,
  extractTreeAttributes
} from "../shared/passive-tree-edit";

describe("edição da árvore de passivas", () => {
  const starters = new Set(["100"]);
  const links = [
    { a: "100", b: "101" },
    { a: "101", b: "102" },
    { a: "102", b: "103" },
    { a: "101", b: "104" }
  ];

  it("aloca todos os nós da rota ignorando o ponto de partida", () => {
    const { nextNodes, addedNodes } = allocatePassiveRoute([], ["100", "101", "102", "103"], starters);
    expect(addedNodes).toEqual([101, 102, 103]);
    expect(nextNodes).toEqual([101, 102, 103]);
  });

  it("desaloca um nó e poda automaticamente ramos desconectados do início", () => {
    const { nextNodes, removedNodes } = deallocatePassiveNode([101, 102, 103, 104], 102, links, starters);
    expect(nextNodes.sort()).toEqual([101, 104]);
    expect(removedNodes.sort()).toEqual([102, 103]);
  });

  it("mantém nós conectados por caminho alternativo ao desalocar", () => {
    const loopLinks = [...links, { a: "104", b: "103" }];
    const { nextNodes, removedNodes } = deallocatePassiveNode([101, 102, 103, 104], 102, loopLinks, starters);
    expect(nextNodes.sort()).toEqual([101, 103, 104]);
    expect(removedNodes).toEqual([102]);
  });

  it("agrega e soma atributos numéricos da árvore e extrai For/Des/Int", () => {
    const nodes = [
      { stats: ["+10 to Dexterity", "12% increased Damage"] },
      { stats: ["+5 to Dexterity", "+5 to all Attributes", "8% increased Damage"] }
    ];
    const aggregated = aggregatePassiveStats(nodes);
    expect(aggregated.map((s) => s.text)).toContain("+15 to Dexterity");
    expect(aggregated.map((s) => s.text)).toContain("20% increased Damage");
    expect(extractTreeAttributes(nodes)).toEqual({ str: 5, dex: 20, int: 5 });
  });
});
