"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Shield, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { findPoe2Class, POE2_CLASSES } from "@/lib/poe2-classes";
import { launchSkillEntries } from "@/lib/poe2-launch-gems";
import { Inset, Panel, Shell, ShellHeader } from "@/components/ui/surface";
import {
  BannerStack,
  NumberPopIn,
  Tooltip,
  type StackBanner,
} from "@/components/ui/transitions";
import { COMPANION_SLOTS, type CompanionSlot, type GggItem } from "@/lib/catalog/types";
import type { Dictionary } from "@/lib/i18n";

type ManualCharacter = {
  id: string;
  name: string;
  class: string | null;
  ascendancy: string | null;
  level: number | null;
  mainSkill: string | null;
  league: string | null;
  isActive: boolean;
};

export function ManualCharacterPanel({ dictionary }: { dictionary: Dictionary }) {
  const [characters, setCharacters] = useState<ManualCharacter[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [equipment, setEquipment] = useState<GggItem[]>([]);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState("");
  const [charClass, setCharClass] = useState("");
  const [ascendancy, setAscendancy] = useState("");
  const [level, setLevel] = useState("");
  const [mainSkill, setMainSkill] = useState("");
  const [league, setLeague] = useState("Standard");

  const [slot, setSlot] = useState<CompanionSlot>("Weapon");
  const [rawText, setRawText] = useState("");
  const [banners, setBanners] = useState<StackBanner[]>([]);
  const [saving, setSaving] = useState(false);
  const classInfo = findPoe2Class(charClass);
  const skillOptions = launchSkillEntries();

  const pushBanner = useCallback((text: string, type: StackBanner["type"]) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setBanners((prev) => [{ id, text, type }, ...prev].slice(0, 3));
  }, []);

  const dismissBanner = useCallback((id: string) => {
    setBanners((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const loadCharacters = useCallback(async () => {
    const res = await fetch("/api/companion/characters");
    if (!res.ok) return;
    const payload = (await res.json()) as { characters?: ManualCharacter[] };
    const list = Array.isArray(payload.characters) ? payload.characters : [];
    setCharacters(list);
    setSelectedId((prev) => {
      if (prev && list.some((c) => c.id === prev)) return prev;
      return list.find((c) => c.isActive)?.id ?? list[0]?.id ?? null;
    });
  }, []);

  const loadGear = useCallback(async (charId: string) => {
    const res = await fetch(`/api/companion/characters/${encodeURIComponent(charId)}/gear`);
    if (!res.ok) {
      setEquipment([]);
      return;
    }
    const payload = (await res.json()) as { character?: { equipment?: GggItem[] } };
    setEquipment(Array.isArray(payload.character?.equipment) ? payload.character.equipment : []);
  }, []);

  useEffect(() => {
    void loadCharacters();
  }, [loadCharacters]);

  useEffect(() => {
    if (selectedId) {
      void loadGear(selectedId);
    } else {
      setEquipment([]);
    }
  }, [selectedId, loadGear]);

  async function handleSaveCharacter(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/companion/characters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          class: charClass.trim() || null,
          ascendancy: ascendancy.trim() || null,
          level: level ? Number(level) : null,
          mainSkill: mainSkill.trim() || null,
          league: league.trim() || "Standard",
          isActive: true
        })
      });
      const payload = await res.json();
      if (!res.ok) {
        pushBanner(payload.error ?? "Unable to save character.", "error");
        return;
      }
      setName("");
      setCharClass("");
      setAscendancy("");
      setLevel("");
      setMainSkill("");
      setShowForm(false);
      await loadCharacters();
      if (payload.character?.id) setSelectedId(payload.character.id);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveGear(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || !rawText.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/companion/characters/${encodeURIComponent(selectedId)}/gear`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slot, rawText })
      });
      const payload = await res.json();
      if (!res.ok) {
        pushBanner(payload.error ?? "Unable to parse item.", "error");
        return;
      }
      setRawText("");
      pushBanner(dictionary.dashboard.manualItemSaved, "success");
      await loadGear(selectedId);
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveGear(targetSlot: CompanionSlot) {
    if (!selectedId) return;
    const res = await fetch(
      `/api/companion/characters/${encodeURIComponent(selectedId)}/gear?slot=${encodeURIComponent(targetSlot)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      await loadGear(selectedId);
    }
  }

  return (
    <Shell>
      <ShellHeader
        icon={Shield}
        title={dictionary.dashboard.manualTitle}
        badge={<Badge variant="default">{dictionary.dashboard.manualActiveBadge}</Badge>}
        subtitle={dictionary.dashboard.manualSubtitle}
        aside={
          <Button variant="primary" size="sm" onClick={() => setShowForm((v) => !v)}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {dictionary.dashboard.manualAddCharacter}
          </Button>
        }
      />

      <Panel className="space-y-4 p-3.5">
        {showForm && (
          <Inset className="p-3.5">
            <form onSubmit={handleSaveCharacter} className="grid gap-3 md:grid-cols-3">
              <Input
                placeholder={dictionary.dashboard.manualCharName}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Select
                aria-label={dictionary.dashboard.manualCharClass}
                value={charClass}
                onChange={(e) => {
                  setCharClass(e.target.value);
                  setAscendancy("");
                }}
              >
                <option value="">{dictionary.dashboard.manualCharClass}</option>
                {POE2_CLASSES.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.nameEn}
                    {cls.namePt !== cls.nameEn ? ` (${cls.namePt})` : ""}
                  </option>
                ))}
              </Select>
              <Select
                aria-label={dictionary.dashboard.manualCharAscendancy}
                value={ascendancy}
                disabled={!classInfo}
                onChange={(e) => setAscendancy(e.target.value)}
              >
                <option value="">{dictionary.dashboard.manualCharAscendancy}</option>
                {classInfo?.ascendancies.map((asc) => (
                  <option key={asc} value={asc}>
                    {asc}
                  </option>
                ))}
              </Select>
              <Input
                type="number"
                min={1}
                max={100}
                placeholder={dictionary.dashboard.manualCharLevel}
                value={level}
                onChange={(e) => setLevel(e.target.value)}
              />
              <div>
                <Input
                  placeholder={dictionary.dashboard.manualCharSkill}
                  value={mainSkill}
                  list="luminarch-skill-suggestions"
                  onChange={(e) => setMainSkill(e.target.value)}
                />
                <datalist id="luminarch-skill-suggestions">
                  {skillOptions.map((skill) => (
                    <option key={skill.en} value={skill.en} />
                  ))}
                </datalist>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Input
                  placeholder={dictionary.dashboard.manualCharLeague}
                  value={league}
                  onChange={(e) => setLeague(e.target.value)}
                />
                <Button type="submit" variant="primary" size="sm" disabled={saving} className="w-full sm:w-auto">
                  {dictionary.dashboard.manualSaveCharacter}
                </Button>
              </div>
            </form>
          </Inset>
        )}

        <BannerStack banners={banners} onDismiss={dismissBanner} />

        {characters.length > 0 ? (
          <div className="grid gap-4">
            <div className="flex flex-wrap gap-2">
              {characters.map((char) => {
                const selected = char.id === selectedId;
                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => setSelectedId(char.id)}
                    className={[
                      "h-8 rounded-full px-3.5 text-[0.8125rem] font-medium transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
                      selected
                        ? "bg-foreground/[0.12] text-foreground"
                        : "bg-foreground/[0.05] text-muted-foreground hover:bg-foreground/[0.08] hover:text-foreground"
                    ].join(" ")}
                  >
                    {char.name}
                    {char.class ? ` · ${char.class}` : ""}
                    {char.level ? (
                      <>
                        {` (${dictionary.dashboard.level} `}
                        <NumberPopIn value={char.level} />
                        {")"}
                      </>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {selectedId && (
              <div className="grid gap-3 md:grid-cols-2">
                <Inset className="p-4">
                  <form onSubmit={handleSaveGear} className="grid gap-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                      <label className="text-xs font-semibold uppercase tracking-poe-wider text-poe-rust">
                        {dictionary.dashboard.manualSelectSlot}
                      </label>
                      <div className="w-full sm:w-44">
                        <Select
                          value={slot}
                          onChange={(e) => setSlot(e.target.value as CompanionSlot)}
                        >
                          {COMPANION_SLOTS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>

                    <Textarea
                      rows={5}
                      className="font-mono text-xs"
                      placeholder={dictionary.dashboard.manualPasteItem}
                      value={rawText}
                      onChange={(e) => setRawText(e.target.value)}
                    />

                    <Button type="submit" variant="primary" size="sm" disabled={saving || !rawText.trim()}>
                      {dictionary.dashboard.manualSaveItem}
                    </Button>
                  </form>
                </Inset>

                <Inset className="p-4">
                  <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-poe-wider text-poe-rust">
                    {dictionary.dashboard.manualEquippedSlots}
                    {equipment.length > 0 && (
                      <Badge variant="default" showIcon={false}>
                        <NumberPopIn value={equipment.length} />
                      </Badge>
                    )}
                  </h3>
                  {equipment.length > 0 ? (
                    <div className="grid gap-2">
                      {equipment.map((item) => (
                        <div
                          key={item.id ?? item.inventoryId}
                          className="flex items-center justify-between gap-2 rounded-xl bg-foreground/[0.05] px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-mono text-poe-gold">{item.inventoryId}: </span>
                            <span className="font-semibold text-poe-text">
                              {[item.name, item.typeLine].filter(Boolean).join(" — ")}
                            </span>
                          </div>
                          {item.inventoryId && (
                            <Tooltip content={dictionary.dashboard.manualRemoveItem}>
                              <button
                                type="button"
                                onClick={() => void handleRemoveGear(item.inventoryId!)}
                                className="inline-flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white/10 hover:text-negative"
                                aria-label={dictionary.dashboard.manualRemoveItem}
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </Tooltip>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-poe-muted">
                      {dictionary.dashboard.manualNoCharacters}
                    </p>
                  )}
                </Inset>
              </div>
            )}
          </div>
        ) : (
          <p className="px-1 text-sm text-poe-muted">{dictionary.dashboard.manualNoCharacters}</p>
        )}
      </Panel>
    </Shell>
  );
}
