import { describe, expect, it } from "vitest";
import { parsePobBuildViews } from "../main/pob2-build-views";

describe("PoB2 build views", () => {
  it("reads the active tree and active skill set without mixing alternate presets", () => {
    const data = parsePobBuildViews(`<PathOfBuilding><Tree activeSpec="2">
      <Spec title="Início" treeVersion="0_4" nodes="10,10,12,bad"/><Spec treeVersion="0_5" nodes="20,21" />
      </Tree><Skills activeSkillSet="7">
      <SkillSet title="Ato 1" id="1"><Skill><Gem nameSpec="Ice Strike" /></Skill></SkillSet>
      <SkillSet id="7" title="Boss &amp; mapa">
        <Skill removed="true"><Gem nameSpec="Ignore" /></Skill>
        <Skill enabled="true" label="Grupo principal"><Gem level="20" nameSpec="Ice Strike"/><Gem quality="0" enabled="false" nameSpec="Martial Tempo"/></Skill>
      </SkillSet></Skills></PathOfBuilding>`);
    expect(data.activePassiveSpec).toBe(1);
    expect(data.passiveSpecs[0].nodes).toEqual([10,12]);
    expect(data.passiveSpecs[1]).toMatchObject({version:"0_5",nodes:[20,21]});
    expect(data.activeSkillSet).toBe("7");
    expect(data.skillSets[1].title).toBe("Boss & mapa");
    expect(data.skillSets[1].groups).toHaveLength(1);
    expect(data.skillSets[1].groups[0].gems[1]).toMatchObject({name:"Martial Tempo",quality:0,enabled:false});
  });

  it("does not invent a tree or gem groups for an older import", () => {
    expect(parsePobBuildViews("<PathOfBuilding/>")).toMatchObject({passiveSpecs:[],skillSets:[]});
  });
});
